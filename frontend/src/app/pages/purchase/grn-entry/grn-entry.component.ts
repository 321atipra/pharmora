import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Location } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonEditTableComponent } from '@/core/shared/common-edit-table/common-edit-table.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { PurchaseService } from '@/core/service/purchase.service';
import { apiError } from '@/core/service/api.service';
import { GRNItem, PurchaseOrder } from '@/core/interface/purchase.interface';
import { SelectOption } from '@/core/interface/select-option.interface';

/** One GRN line as a plain table row for the config-driven edit table. */
interface GrnRow {
  id: number;
  medicineId: number;
  packUnitId?: number;
  rate: number;
  medicineName: string;
  orderedQty: number;
  batchNo: string;
  expiryDate: Date | null;
  mrp: number | null;
  receivedQty: number;
  freeQty: number;
  gstSlab: number;
}

@Component({
  selector: 'app-grn-entry',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    SelectModule,
    TagModule,
    BreadcrumbsComponent,
    CommonEditTableComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './grn-entry.component.html',
  styleUrl: './grn-entry.component.scss',
})
export class GrnEntryComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PurchaseService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  readonly poOptions: SelectOption<number>[] = this.service
    .getReceivablePOs()
    .map((o) => ({ label: `${o.poNumber} — ${o.supplierName}`, value: o.id }));

  readonly selectedPo = signal<PurchaseOrder | undefined>(undefined);
  readonly minExpiry = new Date();

  readonly form: FormGroup = this.fb.group({
    poId: [null, Validators.required],
    receiptDate: [new Date(), Validators.required],
  });

  /** GRN lines as plain rows consumed by the config-driven edit table. */
  readonly lineRows = signal<GrnRow[]>([]);

  readonly GRN_LINES_CONFIG = {
    tableId: 'GRN_LINES',
    dataKey: 'id',
    columns: [
      {
        field: 'medicineName',
        header: 'app.label.medicine',
        readonly: true,
        width: '16%',
      },
      {
        field: 'orderedQty',
        header: 'app.label.ordered.qty',
        type: 'number',
        readonly: true,
        width: '8%',
      },
      {
        field: 'batchNo',
        header: 'app.label.batch.no',
        type: 'string',
        width: '13%',
      },
      {
        field: 'expiryDate',
        header: 'app.label.expiry.date',
        type: 'datePicker',
        width: '14%',
      },
      {
        field: 'mrp',
        header: 'app.label.mrp',
        type: 'number',
        min: 0,
        width: '13%',
      },
      {
        field: 'receivedQty',
        header: 'app.label.received.qty',
        type: 'number',
        min: 0,
        width: '10%',
      },
      {
        field: 'freeQty',
        header: 'app.label.free.quantity',
        type: 'number',
        min: 0,
        width: '10%',
      },
      {
        field: 'gstSlab',
        header: 'app.label.gst.percent',
        type: 'number',
        readonly: true,
        width: '8%',
      },
    ],
  };

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.loadPo(Number(idParam));
    }
  }

  onPoChange(poId: number | null): void {
    if (poId === null) {
      this.selectedPo.set(undefined);
      this.lineRows.set([]);
      return;
    }
    this.loadPo(poId);
  }

  private loadPo(poId: number): void {
    const po = this.service.getById(poId);
    this.selectedPo.set(po);
    this.form.get('poId')?.setValue(poId, { emitEvent: false });
    this.lineRows.set(
      (po?.items ?? []).map((line, i) => ({
        id: i + 1,
        medicineId: line.medicineId,
        packUnitId: line.packUnitId,
        rate: line.rate,
        medicineName: line.medicineName,
        orderedQty: line.qty,
        batchNo: '',
        expiryDate: null,
        mrp: null,
        // what is still to come on this line
        receivedQty: Math.max(0, line.qty - (line.receivedQty ?? 0)),
        freeQty: 0,
        gstSlab: line.gstSlab,
      })),
    );
  }

  /** BR-PUR-05 — expiry on or before today cannot be received. */
  private isExpired(row: GrnRow): boolean {
    if (!row.expiryDate) return false;
    const expiry = new Date(row.expiryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return expiry.getTime() <= today.getTime();
  }

  /** Date → "yyyy-mm-dd" in local time (toISOString would shift a day in IST). */
  private toIso(value: unknown): string {
    if (value instanceof Date) {
      const m = String(value.getMonth() + 1).padStart(2, '0');
      const d = String(value.getDate()).padStart(2, '0');
      return `${value.getFullYear()}-${m}-${d}`;
    }
    if (typeof value === 'string') return value.slice(0, 10);
    return '';
  }

  readonly saving = signal(false);

  async onSubmit(): Promise<void> {
    if (this.saving()) return;
    this.form.markAllAsTouched();
    const po = this.selectedPo();
    const rows = this.lineRows();
    if (this.form.invalid || !po || rows.length === 0) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.goods.receipt'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    // BR-PUR-05 — block any expired batch line.
    if (rows.some((row) => this.isExpired(row))) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.goods.receipt'),
        detail: this.translate.instant('app.error.expired.batch'),
      });
      return;
    }

    const grnItems: GRNItem[] = rows.map((row) => ({
      medicineId: row.medicineId,
      packUnitId: row.packUnitId,
      rate: row.rate,
      medicineName: row.medicineName,
      orderedQty: row.orderedQty,
      batchNo: row.batchNo,
      expiryDate: this.toIso(row.expiryDate),
      mrp: row.mrp ?? 0,
      receivedQty: row.receivedQty,
      freeQty: row.freeQty,
      gstSlab: row.gstSlab,
    }));

    this.saving.set(true);
    try {
      const posted = await this.service.receive({
        poId: po.id,
        poNumber: po.poNumber,
        supplierName: po.supplierName,
        receiptDate: this.toIso(this.form.get('receiptDate')?.value),
        items: grnItems,
      });

      this.messageService.add({
        severity: 'success',
        summary: this.translate.instant('app.title.goods.receipt'),
        detail: this.translate.instant('app.label.grn.posted', {
          grn: posted.grnNumber,
        }),
      });

      setTimeout(() => this.router.navigate(['/purchase']), 500);
    } catch (err) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.goods.receipt'),
        detail: apiError(err),
      });
    } finally {
      this.saving.set(false);
    }
  }

  cancel(): void {
    void this.router.navigate(['/purchase']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
