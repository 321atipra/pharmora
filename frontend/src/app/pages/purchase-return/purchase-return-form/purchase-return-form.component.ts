import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DecimalPipe, Location } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonEditTableComponent } from '@/core/shared/common-edit-table/common-edit-table.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import {
  RETURN_AUTO_APPROVE_LIMIT,
  PurchaseReturnService,
} from '@/core/service/purchase-return.service';
import { SupplierService } from '@/core/service/supplier.service';
import { MedicineService } from '@/core/service/medicine.service';
import {
  CreatePurchaseReturnRequest,
  PurchaseReturnItem,
  PurchaseReturnStatus,
  ReturnReasonCode,
} from '@/core/interface/purchase-return.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { PurchaseReturnReason } from '@/core/constrains/purchase-return.constant';

/** One return line as a plain table row for the config-driven edit table. */
interface PurchaseReturnRow {
  id: number;
  medicineId: number | null;
  medicineName: string;
  batchNo: string;
  qty: number;
  rate: number | null;
  gstSlab: number;
  reasonCode: ReturnReasonCode | null;
  lineTotal: number;
}

@Component({
  selector: 'app-purchase-return-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    TagModule,
    BreadcrumbsComponent,
    CommonEditTableComponent,
    WrapSelectComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './purchase-return-form.component.html',
  styleUrl: './purchase-return-form.component.scss',
})
export class PurchaseReturnFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PurchaseReturnService);
  private readonly supplierService = inject(SupplierService);
  private readonly medicineService = inject(MedicineService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;
  readonly status = signal<PurchaseReturnStatus | null>(null);
  readonly total = signal(0);

  private nextLineId = 1;

  readonly supplierOptions: SelectOption<number | string>[] =
    this.supplierService
      .getAll()
      .filter((s) => s.status === StatusConstant.ACTIVE)
      .map((s) => ({ label: s.name, value: s.id }));

  readonly medicineOptions: SelectOption<number | string>[] =
    this.medicineService.getAll().map((m) => ({
      label: `${m.brandName} (${m.genericName})`,
      value: m.id,
    }));

  readonly reasonOptions: SelectOption<number | string>[] = [
    { label: 'Expired', value: PurchaseReturnReason.EXPIRED },
    { label: 'Damaged', value: PurchaseReturnReason.DAMAGED },
    { label: 'Near Expiry', value: PurchaseReturnReason.NEAR_EXPIRY },
    { label: 'Wrong Supply', value: PurchaseReturnReason.WRONG_SUPPLY },
    { label: 'Overstock', value: PurchaseReturnReason.OVERSTOCK },
  ];
  readonly gstOptions: SelectOption<number | string>[] = [
    { label: '0%', value: 0 },
    { label: '5%', value: 5 },
    { label: '12%', value: 12 },
    { label: '18%', value: 18 },
    { label: '28%', value: 28 },
  ];

  readonly form: FormGroup = this.fb.group({
    supplierId: [null, Validators.required],
    grnReference: ['', Validators.required],
    returnDate: [new Date(), Validators.required],
    reasonCode: [null, Validators.required],
  });

  /** Return lines as plain rows consumed by the config-driven edit table. */
  readonly lineRows = signal<PurchaseReturnRow[]>([]);

  readonly RETURN_ITEMS_CONFIG = {
    tableId: 'RETURN_ITEMS',
    dataKey: 'id',
    columns: [
      {
        field: 'medicineId',
        header: 'app.label.medicine',
        type: 'dropdown',
        options: this.medicineOptions,
        width: '22%',
      },
      {
        field: 'batchNo',
        header: 'app.label.batch.no',
        type: 'string',
        width: '13%',
      },
      {
        field: 'qty',
        header: 'app.label.quantity',
        type: 'number',
        min: 1,
        align: 'right',
        width: '9%',
      },
      {
        field: 'rate',
        header: 'app.label.rate',
        type: 'number',
        min: 0,
        align: 'right',
        width: '13%',
      },
      {
        field: 'gstSlab',
        header: 'app.label.gst.percent',
        type: 'dropdown',
        options: this.gstOptions,
        width: '10%',
      },
      {
        field: 'reasonCode',
        header: 'app.label.reason',
        type: 'dropdown',
        options: this.reasonOptions,
        width: '13%',
      },
      {
        field: 'lineTotal',
        currency: true,
        header: 'app.label.line.total',
        type: 'number',
        readonly: true,
        align: 'right',
        width: '12%',
      },
    ],
    actions: [
      {
        buttonId: ActionConstant.DELETE,
        icon: 'pi pi-trash',
        tooltip: 'Delete',
        size: 'rounded',
        severity: 'danger',
        class: 'bg-white outlined text-[14px] border-red-300 text-red-600',
        type: 'BUTTON',
      },
    ],
  };

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.status.set(existing.status);
        this.form.patchValue({
          supplierId: existing.supplierId,
          grnReference: existing.grnReference,
          returnDate: existing.returnDate
            ? new Date(existing.returnDate)
            : null,
          reasonCode: existing.reasonCode,
        });
        this.lineRows.set(existing.items.map((it) => this.buildRow(it)));
      }
    }

    if (this.lineRows().length === 0) {
      this.addItem();
    }

    this.recompute();
  }

  private buildRow(item?: Partial<PurchaseReturnItem>): PurchaseReturnRow {
    return {
      id: this.nextLineId++,
      medicineId: item?.medicineId ?? null,
      medicineName: item?.medicineName ?? '',
      batchNo: item?.batchNo ?? '',
      qty: item?.qty ?? 1,
      rate: item?.rate ?? null,
      gstSlab: item?.gstSlab ?? 12,
      reasonCode: item?.reasonCode ?? null,
      lineTotal: item?.lineTotal ?? 0,
    };
  }

  addItem(): void {
    this.lineRows.update((rows) => [...rows, this.buildRow()]);
  }

  private calcLineTotal(row: PurchaseReturnRow): number {
    const qty = Number(row.qty) || 0;
    const rate = Number(row.rate) || 0;
    const gst = Number(row.gstSlab) || 0;
    // round to paise so totals never show float noise like 1344.0000000000002
    return Math.round(qty * rate * (1 + gst / 100) * 100) / 100;
  }

  private recompute(): void {
    const total = this.lineRows().reduce(
      (sum, row) => sum + this.calcLineTotal(row),
      0,
    );
    this.total.set(total);
  }

  /**
   * Config-mode edits the plain row object directly. On save recompute the
   * derived medicine name + line total, then refresh the signal so footer
   * totals update. DELETE removes the row by its `dataKey`.
   */
  handleAction(event: { action: string; row: PurchaseReturnRow }): void {
    if (event.action === ActionConstant.SAVE_INIT && event.row) {
      const row = event.row;
      if (row.medicineId != null) {
        const medicine = this.medicineService.getById(row.medicineId);
        if (medicine) {
          row.medicineName = `${medicine.brandName} (${medicine.genericName})`;
        }
      }
      row.lineTotal = this.calcLineTotal(row);
      this.lineRows.set([...this.lineRows()]);
      this.recompute();
      return;
    }

    if (event.action === ActionConstant.DELETE && event.row) {
      this.lineRows.set(this.lineRows().filter((r) => r.id !== event.row.id));
      if (this.lineRows().length === 0) {
        this.addItem();
      }
      this.recompute();
    }
  }

  get isEdit(): boolean {
    return this.editId !== null;
  }

  get isApprovable(): boolean {
    const s = this.status();
    return (
      this.isEdit &&
      (s === StatusConstant.DRAFT || s === StatusConstant.PENDING_APPROVAL)
    );
  }

  get isReadOnly(): boolean {
    const s = this.status();
    return s === StatusConstant.APPROVED || s === StatusConstant.COMPLETED;
  }

  /** ASSM-PRET-01 — above the officer limit needs Store Manager approval. */
  get needsManager(): boolean {
    return this.total() > RETURN_AUTO_APPROVE_LIMIT;
  }

  hasError(
    group: AbstractControl | null,
    field: string,
    error = 'required',
  ): boolean {
    const control = group?.get(field);
    return (
      !!control && control.hasError(error) && (control.dirty || control.touched)
    );
  }

  private toIso(value: unknown): string {
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'string') return value.slice(0, 10);
    return '';
  }

  private buildPayload(
    status: PurchaseReturnStatus,
  ): CreatePurchaseReturnRequest {
    const raw = this.form.getRawValue();
    const supplier = this.supplierService.getById(raw.supplierId);
    const items: PurchaseReturnItem[] = this.lineRows().map((row) => {
      let medicineName = row.medicineName;
      if (!medicineName && row.medicineId != null) {
        const medicine = this.medicineService.getById(row.medicineId);
        if (medicine) {
          medicineName = `${medicine.brandName} (${medicine.genericName})`;
        }
      }
      return {
        medicineId: row.medicineId ?? 0,
        medicineName,
        batchNo: row.batchNo,
        qty: row.qty,
        rate: row.rate ?? 0,
        gstSlab: row.gstSlab,
        reasonCode: row.reasonCode as ReturnReasonCode,
        lineTotal: this.calcLineTotal(row),
      };
    });
    return {
      supplierId: raw.supplierId,
      supplierName: supplier?.name ?? '',
      grnReference: raw.grnReference,
      returnDate: this.toIso(raw.returnDate),
      reasonCode: raw.reasonCode as ReturnReasonCode,
      items,
      total: 0,
      status,
    };
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.lineRows().length === 0) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.purchase.return'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    // ASSM-PRET-01 — over limit routes to Pending Approval, else auto-approve.
    const status: PurchaseReturnStatus = this.needsManager
      ? StatusConstant.PENDING_APPROVAL
      : StatusConstant.APPROVED;
    const payload = this.buildPayload(status);

    if (this.isEdit && this.editId !== null) {
      this.service.update(this.editId, payload);
      if (status === StatusConstant.APPROVED) {
        this.service.approve(this.editId);
      }
    } else {
      const created = this.service.create(payload);
      if (status === StatusConstant.APPROVED) {
        this.service.approve(created.id);
      }
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.purchase.return'),
      detail: this.translate.instant(
        this.isEdit ? 'app.label.return.updated' : 'app.label.return.saved',
      ),
    });

    setTimeout(() => this.router.navigate(['/purchase-return']), 400);
  }

  approve(): void {
    if (this.editId === null) return;
    const debitNoteNo = this.service.approve(this.editId);
    this.status.set(StatusConstant.APPROVED);
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.purchase.return'),
      detail: this.translate.instant('app.label.debit.note.generated', {
        dn: debitNoteNo,
      }),
    });
    setTimeout(() => this.router.navigate(['/purchase-return']), 500);
  }

  cancel(): void {
    this.router.navigate(['/purchase-return']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
