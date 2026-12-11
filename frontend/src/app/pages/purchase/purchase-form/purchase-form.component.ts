import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Location } from '@angular/common';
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
import { TextareaModule } from 'primeng/textarea';
import { TagModule } from 'primeng/tag';
import { DecimalPipe } from '@angular/common';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonEditTableComponent } from '@/core/shared/common-edit-table/common-edit-table.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import {
  PO_AUTO_APPROVE_LIMIT,
  PO_STORE_MANAGER_LIMIT,
  PurchaseService,
} from '@/core/service/purchase.service';
import { SupplierService } from '@/core/service/supplier.service';
import { MedicineService } from '@/core/service/medicine.service';
import {
  CreatePurchaseOrderRequest,
  POItem,
  POPackType,
  POStatus,
} from '@/core/interface/purchase.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import {
  PurchaseOrderStatus,
  PurchasePackType,
} from '@/core/constrains/purchase.constant';

/** One PO line as a plain table row for the config-driven edit table. */
interface PoLineRow {
  id: number;
  medicineId: number | null;
  medicineName: string;
  qty: number;
  packType: number | string;
  rate: number | null;
  gstSlab: number;
  lineTotal: number;
}

@Component({
  selector: 'app-purchase-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    TextareaModule,
    TagModule,
    BreadcrumbsComponent,
    CommonEditTableComponent,
    WrapSelectComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './purchase-form.component.html',
  styleUrl: './purchase-form.component.scss',
})
export class PurchaseFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PurchaseService);
  private readonly supplierService = inject(SupplierService);
  private readonly medicineService = inject(MedicineService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;
  readonly status = signal<POStatus | null>(null);

  readonly packOptions: SelectOption<number | string>[] = [
    { label: 'Strip', value: PurchasePackType.STRIP },
    { label: 'Box', value: PurchasePackType.BOX },
    { label: 'Loose', value: PurchasePackType.LOOSE },
  ];
  readonly gstOptions: SelectOption<number | string>[] = [
    { label: '0%', value: 0 },
    { label: '5%', value: 5 },
    { label: '12%', value: 12 },
    { label: '18%', value: 18 },
    { label: '28%', value: 28 },
  ];

  /** BR-PUR-02 — only Active suppliers with GSTIN + Drug License populated. */
  readonly supplierOptions: SelectOption<number | string>[] =
    this.supplierService
      .getAll()
      .filter(
        (s) =>
          s.status === StatusConstant.ACTIVE && !!s.gstin && !!s.drugLicenseNo,
      )
      .map((s) => ({ label: s.name, value: s.id }));

  readonly medicineOptions: SelectOption<number | string>[] =
    this.medicineService
      .getAll()
      .filter((m) => m.status === StatusConstant.ACTIVE)
      .map((m) => ({
        label: `${m.brandName} (${m.genericName})`,
        value: m.id,
      }));

  readonly form: FormGroup = this.fb.group({
    supplierId: [null, Validators.required],
    orderDate: [new Date(), Validators.required],
    expectedDate: [null, Validators.required],
    remarks: [''],
  });

  /** PO lines as plain rows consumed by the config-driven edit table. */
  readonly lineRows = signal<PoLineRow[]>([]);
  private nextId = 1;

  readonly PO_LINES_CONFIG = {
    tableId: 'PO_LINES',
    dataKey: 'id',
    columns: [
      {
        field: 'medicineId',
        header: 'app.label.medicine',
        type: 'dropdown',
        options: this.medicineOptions,
        width: '26%',
      },
      {
        field: 'qty',
        header: 'app.label.quantity',
        type: 'number',
        min: 1,
        width: '10%',
      },
      {
        field: 'packType',
        header: 'app.label.pack.type',
        type: 'dropdown',
        options: this.packOptions,
        width: '14%',
      },
      {
        field: 'rate',
        header: 'app.label.rate',
        type: 'number',
        min: 0,
        width: '14%',
      },
      {
        field: 'gstSlab',
        header: 'app.label.gst.percent',
        type: 'dropdown',
        options: this.gstOptions,
        width: '12%',
      },
      {
        field: 'lineTotal',
        currency: true,
        header: 'app.label.line.total',
        type: 'tag',
        align: 'right',
        width: '16%',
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

  /** Running subtotal / GST / grand total derived from the line rows. */
  readonly totals = computed(() => {
    let subTotal = 0;
    let gstTotal = 0;
    for (const row of this.lineRows()) {
      const qty = Number(row.qty) || 0;
      const rate = Number(row.rate) || 0;
      const gst = Number(row.gstSlab) || 0;
      subTotal += qty * rate;
      gstTotal += (qty * rate * gst) / 100;
    }
    return { subTotal, gstTotal, grandTotal: subTotal + gstTotal };
  });

  /** Which approver band the current grand total falls into. */
  readonly approvalBand = computed(() => {
    const total = this.totals().grandTotal;
    if (total <= PO_AUTO_APPROVE_LIMIT) return 'auto';
    if (total <= PO_STORE_MANAGER_LIMIT) return 'manager';
    return 'owner';
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.status.set(existing.status);
        this.form.patchValue({
          supplierId: existing.supplierId,
          orderDate: existing.orderDate ? new Date(existing.orderDate) : null,
          expectedDate: existing.expectedDate
            ? new Date(existing.expectedDate)
            : null,
          remarks: existing.remarks,
        });
        this.lineRows.set(existing.items.map((it) => this.buildRow(it)));
      }
    }

    if (this.lineRows().length === 0) {
      this.addItem();
    }
  }

  private buildRow(item?: Partial<POItem>): PoLineRow {
    const qty = item?.qty ?? 1;
    const rate = item?.rate ?? null;
    const gstSlab = item?.gstSlab ?? 12;
    return {
      id: this.nextId++,
      medicineId: item?.medicineId ?? null,
      medicineName: item?.medicineName ?? '',
      qty,
      packType: item?.packType ?? PurchasePackType.STRIP,
      rate,
      gstSlab,
      lineTotal: this.computeLineTotal(qty, rate, gstSlab),
    };
  }

  private computeLineTotal(
    qty: number,
    rate: number | null,
    gst: number,
  ): number {
    return (
      Math.round(
        (Number(qty) || 0) * (Number(rate) || 0) * (1 + (Number(gst) || 0) / 100) * 100,
      ) / 100
    );
  }

  addItem(): void {
    this.lineRows.update((rows) => [...rows, this.buildRow()]);
  }

  handleAction(event: { action: string; row: PoLineRow }): void {
    if (event.action === ActionConstant.DELETE) {
      this.lineRows.update((rows) => rows.filter((r) => r.id !== event.row.id));
      return;
    }
    // Config-mode edits the plain row object directly; recompute the
    // derived line total (and refresh the signal) whenever a row is saved.
    if (event.action === ActionConstant.SAVE_INIT && event.row) {
      event.row.lineTotal = this.computeLineTotal(
        event.row.qty,
        event.row.rate,
        event.row.gstSlab,
      );
      this.lineRows.set([...this.lineRows()]);
    }
  }

  get isEdit(): boolean {
    return this.editId !== null;
  }

  get isApprovable(): boolean {
    return this.isEdit && this.status() === StatusConstant.PENDING_APPROVAL;
  }

  get isReadOnly(): boolean {
    const s = this.status();
    return (
      s === PurchaseOrderStatus.RECEIVED ||
      s === PurchaseOrderStatus.PARTIALLY_RECEIVED ||
      s === PurchaseOrderStatus.CANCELLED
    );
  }

  hasError(
    group: AbstractControl | null,
    field: string,
    error = 'required',
  ): boolean {
    const control = group?.get(field);
    // Messages appear only after the user has pressed Save once.
    return !!control && control.hasError(error) && this.submitted();
  }

  private toIso(value: unknown): string {
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'string') return value.slice(0, 10);
    return '';
  }

  private buildPayload(
    status: POStatus,
    approvedBy: string,
  ): CreatePurchaseOrderRequest {
    const raw = this.form.getRawValue();
    const supplier = this.supplierService.getById(raw.supplierId);
    const items: POItem[] = this.lineRows().map((row) => {
      const qty = Number(row.qty) || 0;
      const rate = Number(row.rate) || 0;
      const gstSlab = Number(row.gstSlab) || 0;
      const medicine =
        row.medicineId != null
          ? this.medicineService.getById(row.medicineId)
          : undefined;
      const medicineName = medicine
        ? `${medicine.brandName} (${medicine.genericName})`
        : row.medicineName;
      return {
        medicineId: row.medicineId as number,
        medicineName,
        qty,
        packType: row.packType as POPackType,
        rate,
        gstSlab,
        lineTotal: Math.round(qty * rate * (1 + gstSlab / 100) * 100) / 100,
      };
    });
    return {
      supplierId: raw.supplierId,
      supplierName: supplier?.name ?? '',
      orderDate: this.toIso(raw.orderDate),
      expectedDate: this.toIso(raw.expectedDate),
      status,
      items,
      subTotal: 0,
      gstTotal: 0,
      grandTotal: 0,
      remarks: raw.remarks ?? '',
      approvedBy,
    };
  }

  /** Set on the first Save press; until then no field errors are shown. */
  readonly submitted = signal(false);

  onSubmit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.lineRows().length === 0) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.purchase.order'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    // REQ-PUR-01 — auto-approve within Purchase Officer limit, else Pending Approval.
    const autoApprove = this.totals().grandTotal <= PO_AUTO_APPROVE_LIMIT;
    const status: POStatus = autoApprove
      ? StatusConstant.APPROVED
      : StatusConstant.PENDING_APPROVAL;
    const approvedBy = autoApprove
      ? this.translate.instant('app.label.purchase.officer')
      : '';
    const payload = this.buildPayload(status, approvedBy);

    if (this.isEdit && this.editId !== null) {
      this.service.update(this.editId, payload);
    } else {
      this.service.create(payload);
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.purchase.order'),
      detail: this.translate.instant(
        this.isEdit ? 'app.label.po.updated' : 'app.label.po.saved',
      ),
    });

    setTimeout(() => this.router.navigate(['/purchase']), 400);
  }

  approve(): void {
    if (this.editId === null) return;
    const band = this.approvalBand();
    const approver =
      band === 'owner'
        ? this.translate.instant('app.label.owner')
        : this.translate.instant('app.label.store.manager');
    this.service.approve(this.editId, approver);
    this.status.set(StatusConstant.APPROVED);
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.purchase.order'),
      detail: this.translate.instant('app.label.po.approved'),
    });
    setTimeout(() => this.router.navigate(['/purchase']), 400);
  }

  cancel(): void {
    this.router.navigate(['/purchase']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
