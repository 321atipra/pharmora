import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
import { TagModule } from 'primeng/tag';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonEditTableComponent } from '@/core/shared/common-edit-table/common-edit-table.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import {
  RETURN_APPROVAL_LIMIT,
  SalesReturnService,
} from '@/core/service/sales-return.service';
import { SalesService } from '@/core/service/sales.service';
import {
  CreateSalesReturnRequest,
  RefundMode,
  SalesReturnItem,
  SalesReturnReason,
  SalesReturnStatus,
} from '@/core/interface/sales-return.interface';
import { ScheduleType } from '@/core/interface/sales.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { ScheduleTypeConstant } from '@/core/constrains/sales.constant';
import {
  RefundModeConstant,
  SalesReturnReasonConstant,
} from '@/core/constrains/sales-return.constant';

/** One return line as a plain table row for the config-driven edit table. */
interface SalesReturnLineRow {
  id: number;
  medicineId: number;
  medicineName: string;
  batchNo: string;
  scheduleType: ScheduleType;
  soldQty: number;
  returnQty: number;
  mrp: number;
  discountPct: number;
  gstSlab: number;
  restock: boolean;
  /** Computed net refund for this line (net of discount, incl. GST). */
  refundAmount: number;
  /** Computed GST reversed for the returned quantity. */
  gstReversal: number;
}

@Component({
  selector: 'app-sales-return-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    TagModule,
    BreadcrumbsComponent,
    CommonEditTableComponent,
    WrapSelectComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './sales-return-form.component.html',
  styleUrl: './sales-return-form.component.scss',
})
export class SalesReturnFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(SalesReturnService);
  private readonly salesService = inject(SalesService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;
  readonly status = signal<SalesReturnStatus | null>(null);
  readonly totals = signal<{ refundAmount: number; gstReversal: number }>({
    refundAmount: 0,
    gstReversal: 0,
  });

  readonly invoiceOptions: SelectOption<string | number>[] = this.salesService
    .getReturnableInvoices()
    .map((i) => ({
      label: `${i.invoiceNumber} — ${i.customerName}`,
      value: i.id,
    }));

  readonly reasonOptions: SelectOption<string | number>[] = [
    { label: 'Damaged', value: SalesReturnReasonConstant.DAMAGED },
    { label: 'Expired', value: SalesReturnReasonConstant.EXPIRED },
    { label: 'Wrong Item', value: SalesReturnReasonConstant.WRONG_ITEM },
    {
      label: 'Customer Changed Mind',
      value: SalesReturnReasonConstant.CUSTOMER_CHANGED_MIND,
    },
    {
      label: 'Adverse Reaction',
      value: SalesReturnReasonConstant.ADVERSE_REACTION,
    },
  ];
  readonly refundModeOptions: SelectOption<string | number>[] = [
    { label: 'Cash', value: RefundModeConstant.CASH },
    { label: 'Card', value: RefundModeConstant.CARD },
    { label: 'UPI', value: RefundModeConstant.UPI },
    { label: 'Credit Note', value: RefundModeConstant.CREDIT_NOTE },
  ];

  readonly form: FormGroup = this.fb.group({
    invoiceId: [null, Validators.required],
    invoiceNo: [''],
    customerName: [''],
    returnDate: [new Date(), Validators.required],
    reasonCode: [null, Validators.required],
    refundMode: [RefundModeConstant.CASH as RefundMode, Validators.required],
  });

  /** Return lines as plain rows consumed by the config-driven edit table. */
  readonly lineRows = signal<SalesReturnLineRow[]>([]);

  readonly SALES_RETURN_LINES_CONFIG = {
    tableId: 'SALES_RETURN_LINES',
    dataKey: 'id',
    columns: [
      {
        field: 'medicineName',
        header: 'app.label.medicine',
        readonly: true,
        width: '24%',
      },
      {
        field: 'batchNo',
        header: 'app.label.batch.no',
        readonly: true,
        width: '12%',
      },
      {
        field: 'scheduleType',
        header: 'app.label.schedule',
        readonly: true,
        align: 'center',
        width: '9%',
      },
      {
        field: 'soldQty',
        header: 'app.label.sold.qty',
        type: 'number',
        readonly: true,
        align: 'center',
        width: '9%',
      },
      {
        field: 'returnQty',
        header: 'app.label.return.qty',
        type: 'number',
        min: 0,
        align: 'right',
        width: '11%',
      },
      {
        field: 'gstSlab',
        header: 'app.label.gst.percent',
        type: 'number',
        readonly: true,
        align: 'center',
        width: '8%',
      },
      {
        field: 'restock',
        header: 'app.label.restock',
        type: 'checkbox',
        align: 'center',
        width: '9%',
      },
      {
        field: 'refundAmount',
        currency: true,
        header: 'app.label.refund.amount',
        readonly: true,
        align: 'right',
        width: '13%',
      },
    ],
  };

  /** BR-SRET-06 — high-value returns need Store Manager approval. */
  readonly needsApproval = computed(
    () => this.totals().refundAmount > RETURN_APPROVAL_LIMIT,
  );

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.status.set(existing.status);
        this.form.patchValue({
          invoiceId: existing.invoiceId,
          invoiceNo: existing.invoiceNo,
          customerName: existing.customerName,
          returnDate: existing.returnDate
            ? new Date(existing.returnDate)
            : null,
          reasonCode: existing.reasonCode,
          refundMode: existing.refundMode,
        });
        this.lineRows.set(
          existing.items.map((it, i) =>
            this.buildRow(i + 1, {
              medicineId: it.medicineId,
              medicineName: it.medicineName,
              batchNo: it.batchNo,
              scheduleType: ScheduleTypeConstant.OTC as ScheduleType,
              soldQty: it.soldQty,
              returnQty: it.returnQty,
              mrp: it.mrp,
              discountPct: it.discountPct,
              gstSlab: it.gstSlab,
              restock: it.restock,
            }),
          ),
        );
        if (this.isReadOnly) {
          this.form.disable();
        }
      }
    }

    this.recompute();
  }

  /** Assemble a line row with its computed refund/GST amounts. */
  private buildRow(
    id: number,
    src: Omit<SalesReturnLineRow, 'id' | 'refundAmount' | 'gstReversal'>,
  ): SalesReturnLineRow {
    const { gstReversal, refundAmount } = this.amountsOf(src);
    return { id, ...src, gstReversal, refundAmount };
  }

  /** REQ-SRET-01 — load the original invoice lines for return selection. */
  onInvoiceChange(invoiceId: number): void {
    const invoice = this.salesService.getById(invoiceId);
    if (!invoice) {
      this.lineRows.set([]);
      this.recompute();
      return;
    }
    this.form.patchValue({
      invoiceNo: invoice.invoiceNumber,
      customerName: invoice.customerName,
    });
    this.lineRows.set(
      invoice.items.map((line, i) => {
        // BR-SRET-08 — Schedule H1/X default to Write-off (no restock).
        const restock = !(
          line.scheduleType === ScheduleTypeConstant.H1 ||
          line.scheduleType === ScheduleTypeConstant.X
        );
        return this.buildRow(i + 1, {
          medicineId: line.medicineId,
          medicineName: line.medicineName,
          batchNo: line.batchNo,
          scheduleType: line.scheduleType,
          soldQty: line.qty,
          returnQty: 0,
          mrp: line.mrp,
          discountPct: line.discountPct,
          gstSlab: line.gstSlab,
          restock,
        });
      }),
    );
    this.recompute();
  }

  private amountsOf(i: {
    returnQty: number;
    mrp: number;
    discountPct: number;
    gstSlab: number;
  }): { gstReversal: number; refundAmount: number } {
    const net =
      (Number(i.returnQty) || 0) *
      (Number(i.mrp) || 0) *
      (1 - (Number(i.discountPct) || 0) / 100);
    const gstReversal = +((net * (Number(i.gstSlab) || 0)) / 100).toFixed(2);
    return { gstReversal, refundAmount: +(net + gstReversal).toFixed(2) };
  }

  private recompute(): void {
    let refundAmount = 0;
    let gstReversal = 0;
    for (const row of this.lineRows()) {
      refundAmount += row.refundAmount;
      gstReversal += row.gstReversal;
    }
    this.totals.set({
      refundAmount: +refundAmount.toFixed(2),
      gstReversal: +gstReversal.toFixed(2),
    });
  }

  /**
   * Config-mode edits the plain row object directly; on save recompute the
   * derived refund/GST amounts, refresh the signal so totals update.
   */
  handleAction(event: { action: string; row: SalesReturnLineRow }): void {
    if (event.action === ActionConstant.SAVE_INIT && event.row) {
      const { gstReversal, refundAmount } = this.amountsOf(event.row);
      event.row.gstReversal = gstReversal;
      event.row.refundAmount = refundAmount;
      this.lineRows.set([...this.lineRows()]);
      this.recompute();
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
      s === StatusConstant.APPROVED ||
      s === StatusConstant.COMPLETED ||
      s === StatusConstant.REJECTED
    );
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

  private buildPayload(status: SalesReturnStatus): CreateSalesReturnRequest {
    const raw = this.form.getRawValue();
    const items: SalesReturnItem[] = this.lineRows()
      .filter((r) => Number(r.returnQty) > 0)
      .map((r) => {
        const { gstReversal, refundAmount } = this.amountsOf(r);
        return {
          medicineId: r.medicineId,
          medicineName: r.medicineName,
          batchNo: r.batchNo,
          soldQty: r.soldQty,
          returnQty: r.returnQty,
          mrp: r.mrp,
          discountPct: r.discountPct,
          gstSlab: r.gstSlab,
          restock: r.restock,
          refundAmount,
          gstReversal,
        };
      });
    return {
      invoiceId: raw.invoiceId,
      invoiceNo: raw.invoiceNo,
      customerName: raw.customerName,
      returnDate: this.toIso(raw.returnDate),
      reasonCode: raw.reasonCode as SalesReturnReason,
      refundMode: raw.refundMode as RefundMode,
      items,
      refundAmount: this.totals().refundAmount,
      gstReversal: this.totals().gstReversal,
      restock: items.some((i) => i.restock),
      status,
    };
  }

  private hasReturnQty(): boolean {
    return this.lineRows().some((r) => Number(r.returnQty) > 0);
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || !this.hasReturnQty()) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.sales.return'),
        detail: this.translate.instant('app.error.return.qty.required'),
      });
      return;
    }

    // BR-SRET-06 — over-limit returns route to approval; else auto-approve.
    const status: SalesReturnStatus = this.needsApproval()
      ? StatusConstant.PENDING_APPROVAL
      : StatusConstant.APPROVED;
    const payload = this.buildPayload(status);

    if (this.isEdit && this.editId !== null) {
      this.service.update(this.editId, payload);
      if (status === StatusConstant.APPROVED) {
        const cn = this.service.approve(this.editId);
        this.notifyCreditNote(cn);
      } else {
        this.notifySaved();
      }
    } else {
      const created = this.service.create(payload);
      if (status === StatusConstant.APPROVED) {
        const cn = this.service.approve(created.id);
        this.notifyCreditNote(cn);
      } else {
        this.notifySaved();
      }
    }

    setTimeout(() => this.router.navigate(['/sales-return']), 600);
  }

  approve(): void {
    if (this.editId === null) return;
    const cn = this.service.approve(this.editId);
    this.status.set(StatusConstant.APPROVED);
    this.notifyCreditNote(cn);
    setTimeout(() => this.router.navigate(['/sales-return']), 600);
  }

  private notifySaved(): void {
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.sales.return'),
      detail: this.translate.instant('app.label.sales.return.saved'),
    });
  }

  private notifyCreditNote(creditNoteNo: string): void {
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.sales.return'),
      detail: this.translate.instant('app.label.credit.note.generated', {
        cn: creditNoteNo,
      }),
    });
  }

  cancel(): void {
    this.router.navigate(['/sales-return']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
