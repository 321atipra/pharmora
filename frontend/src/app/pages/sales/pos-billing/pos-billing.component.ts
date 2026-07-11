import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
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
import { Subject, takeUntil } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TagModule } from 'primeng/tag';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonEditTableComponent } from '@/core/shared/common-edit-table/common-edit-table.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { SalesService } from '@/core/service/sales.service';
import { MedicineService } from '@/core/service/medicine.service';
import { CustomerService } from '@/core/service/customer.service';
import {
  CreateSalesInvoiceRequest,
  PaymentMode,
  SaleItem,
  SalesInvoiceStatus,
  ScheduleType,
} from '@/core/interface/sales.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { BillTotals } from '@/core/interface/pos-billing.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import {
  InvoiceStatus,
  PaymentModeConstant,
  ScheduleTypeConstant,
} from '@/core/constrains/sales.constant';

/** One cart line as a plain table row for the config-driven edit table. */
interface PosLineRow {
  id: number;
  medicineId: number;
  medicineName: string;
  batchNo: string;
  scheduleType: ScheduleType;
  qty: number;
  mrp: number;
  discountPct: number;
  gstSlab: number;
  /** Computed = qty * mrp * (1 - discountPct / 100) * (1 + gstSlab / 100). */
  lineTotal: number;
}

@Component({
  selector: 'app-pos-billing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TagModule,
    BreadcrumbsComponent,
    CommonEditTableComponent,
    WrapSelectComponent,
  ],
  templateUrl: './pos-billing.component.html',
  styleUrl: './pos-billing.component.scss',
})
export class PosBillingComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(SalesService);
  private readonly medicineService = inject(MedicineService);
  private readonly customerService = inject(CustomerService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly destroy$ = new Subject<void>();

  readonly viewMode = signal(false);
  readonly status = signal<SalesInvoiceStatus | null>(null);
  readonly invoiceNumber = signal<string>('');
  readonly scheduled = signal(false);

  readonly medicineOptions: SelectOption<string | number>[] =
    this.medicineService
      .getAll()
      .filter(
        (m) =>
          m.status === StatusConstant.ACTIVE &&
          !!this.service.getFefoBatch(m.id),
      )
      .map((m) => ({
        label: `${m.brandName} (${m.genericName})`,
        value: m.id,
      }));

  readonly paymentModes: SelectOption<string | number>[] = [
    { label: 'Cash', value: PaymentModeConstant.CASH },
    { label: 'Card', value: PaymentModeConstant.CARD },
    { label: 'UPI', value: PaymentModeConstant.UPI },
    { label: 'Credit', value: PaymentModeConstant.CREDIT },
  ];

  readonly totals = signal<BillTotals>({
    subTotal: 0,
    itemDiscount: 0,
    billDiscount: 0,
    gstTotal: 0,
    cgst: 0,
    sgst: 0,
    roundOff: 0,
    grandTotal: 0,
  });

  /** Live change-to-return, never negative. */
  change(): number {
    const paid = Number(this.form.get('paidAmount')?.value) || 0;
    const grand = this.totals().grandTotal;
    return Math.max(0, +(paid - grand).toFixed(2));
  }

  readonly picker: FormGroup = this.fb.group({
    medicineId: [null],
    barcode: [''],
  });

  readonly form: FormGroup = this.fb.group({
    customerPhone: [''],
    customerId: [null],
    customerName: ['', Validators.required],
    billDiscount: [0, [Validators.min(0)]],
    paymentMode: [PaymentModeConstant.CASH as PaymentMode, Validators.required],
    paidAmount: [null],
    prescription: this.fb.group({
      doctorName: [''],
      prescriptionNo: [''],
    }),
  });

  /** Cart lines as plain rows consumed by the config-driven edit table. */
  readonly lineRows = signal<PosLineRow[]>([]);
  private nextLineId = 1;

  readonly CART_CONFIG = {
    tableId: 'POS_CART_LINES',
    dataKey: 'id',
    columns: [
      {
        field: 'medicineName',
        header: 'app.label.medicine',
        readonly: true,
        width: '22%',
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
        width: '10%',
      },
      {
        field: 'qty',
        header: 'app.label.qty',
        type: 'number',
        min: 1,
        align: 'right',
        width: '9%',
      },
      {
        field: 'mrp',
        header: 'app.label.mrp',
        type: 'number',
        readonly: true,
        align: 'right',
        width: '11%',
      },
      {
        field: 'discountPct',
        header: 'app.label.discount.pct',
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
        align: 'right',
        width: '8%',
      },
      {
        field: 'lineTotal',
        header: 'app.label.line.total',
        readonly: true,
        align: 'right',
        width: '13%',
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

  get prescription(): FormGroup {
    return this.form.get('prescription') as FormGroup;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.viewMode.set(true);
      const existing = this.service.getById(Number(idParam));
      if (existing) {
        this.status.set(existing.status);
        this.invoiceNumber.set(existing.invoiceNumber);
        this.form.patchValue({
          customerId: existing.customerId,
          customerName: existing.customerName,
          paymentMode: existing.paymentMode,
          paidAmount: existing.paidAmount,
          prescription: {
            doctorName: existing.prescriptionRef?.doctorName ?? '',
            prescriptionNo: existing.prescriptionRef?.prescriptionNo ?? '',
          },
        });
        this.lineRows.set(
          existing.items.map((it) => ({
            id: this.nextLineId++,
            medicineId: it.medicineId,
            medicineName: it.medicineName,
            batchNo: it.batchNo,
            scheduleType: it.scheduleType,
            qty: it.qty,
            mrp: it.mrp,
            discountPct: it.discountPct,
            gstSlab: it.gstSlab,
            lineTotal: +this.service.lineTotal(it).toFixed(2),
          })),
        );
        this.form.disable();
      }
    }

    this.recompute();
    this.form.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.recompute());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Customer bar ──────────────────────────────────────
  lookupCustomer(): void {
    const phone = String(this.form.get('customerPhone')?.value ?? '').trim();
    if (!phone) return;
    const match = this.customerService
      .getAll()
      .find((c) => c.phone === phone && c.status === StatusConstant.ACTIVE);
    if (match) {
      this.form.patchValue({
        customerId: match.id,
        customerName: match.name,
      });
      this.messageService.add({
        severity: 'success',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.label.customer.found', {
          name: match.name,
        }),
      });
    } else {
      this.form.patchValue({ customerId: null });
      this.messageService.add({
        severity: 'info',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.label.customer.not.found'),
      });
    }
  }

  // ── Item entry ────────────────────────────────────────
  addItem(): void {
    const barcode = String(this.picker.get('barcode')?.value ?? '').trim();
    let medicineId = this.picker.get('medicineId')?.value as number | null;

    if (!medicineId && barcode) {
      const byBarcode = this.medicineService
        .getAll()
        .find(
          (m) => m.barcode === barcode && m.status === StatusConstant.ACTIVE,
        );
      medicineId = byBarcode?.id ?? null;
    }

    if (!medicineId) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.select.medicine.add'),
      });
      return;
    }

    const medicine = this.medicineService.getById(medicineId);
    if (!medicine) return;

    // BR-SAL-01/02 — auto-select FEFO batch; block when none sellable.
    const batch = this.service.getFefoBatch(medicine.id);
    if (!batch) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.no.sellable.batch'),
      });
      return;
    }

    const row: PosLineRow = {
      id: this.nextLineId++,
      medicineId: medicine.id,
      medicineName: `${medicine.brandName} (${medicine.genericName})`,
      batchNo: batch.batchNo,
      scheduleType: medicine.scheduleType as ScheduleType,
      qty: 1,
      mrp: batch.mrp,
      discountPct: 0,
      gstSlab: medicine.gstSlab,
      lineTotal: 0,
    };
    row.lineTotal = +this.service.lineTotal(row).toFixed(2);
    this.lineRows.set([...this.lineRows(), row]);
    this.picker.reset({ medicineId: null, barcode: '' });
    this.recompute();
  }

  private recompute(): void {
    let subTotal = 0;
    let itemDiscount = 0;
    let gstTotal = 0;
    let hasScheduled = false;

    this.lineRows().forEach((r) => {
      const qty = Number(r.qty) || 0;
      const mrp = Number(r.mrp) || 0;
      const disc = Number(r.discountPct) || 0;
      const gst = Number(r.gstSlab) || 0;
      const schedule = r.scheduleType;
      const gross = qty * mrp;
      const discountAmt = gross * (disc / 100);
      const net = gross - discountAmt;
      subTotal += gross;
      itemDiscount += discountAmt;
      gstTotal += (net * gst) / 100;
      if (
        schedule === ScheduleTypeConstant.H ||
        schedule === ScheduleTypeConstant.H1 ||
        schedule === ScheduleTypeConstant.X
      ) {
        hasScheduled = true;
      }
    });

    const billDiscount = Number(this.form.get('billDiscount')?.value) || 0;
    const rawTotal = subTotal - itemDiscount - billDiscount + gstTotal;
    const grandTotal = Math.max(0, Math.round(rawTotal));
    const roundOff = +(grandTotal - rawTotal).toFixed(2);

    this.totals.set({
      subTotal: +subTotal.toFixed(2),
      itemDiscount: +itemDiscount.toFixed(2),
      billDiscount: +billDiscount.toFixed(2),
      gstTotal: +gstTotal.toFixed(2),
      cgst: +(gstTotal / 2).toFixed(2),
      sgst: +(gstTotal / 2).toFixed(2),
      roundOff,
      grandTotal,
    });

    if (hasScheduled !== this.scheduled()) {
      this.scheduled.set(hasScheduled);
      this.syncPrescriptionValidators(hasScheduled);
    }
  }

  /** BR-SAL-03 — Rx capture becomes mandatory when a scheduled drug is present. */
  private syncPrescriptionValidators(required: boolean): void {
    const doctor = this.prescription.get('doctorName');
    const rxNo = this.prescription.get('prescriptionNo');
    if (required) {
      doctor?.setValidators([Validators.required]);
      rxNo?.setValidators([Validators.required]);
    } else {
      doctor?.clearValidators();
      rxNo?.clearValidators();
    }
    doctor?.updateValueAndValidity({ emitEvent: false });
    rxNo?.updateValueAndValidity({ emitEvent: false });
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

  private buildPayload(status: SalesInvoiceStatus): CreateSalesInvoiceRequest {
    const raw = this.form.getRawValue();
    const items: SaleItem[] = this.lineRows().map((r) => ({
      medicineId: r.medicineId,
      medicineName: r.medicineName,
      batchNo: r.batchNo,
      scheduleType: r.scheduleType,
      qty: r.qty,
      mrp: r.mrp,
      discountPct: r.discountPct,
      gstSlab: r.gstSlab,
      lineTotal: this.service.lineTotal(r),
    }));
    const t = this.totals();
    return {
      invoiceDate: new Date().toISOString().slice(0, 10),
      customerId: raw.customerId ?? null,
      customerName: raw.customerName,
      items,
      subTotal: t.subTotal,
      discountTotal: +(t.itemDiscount + t.billDiscount).toFixed(2),
      gstTotal: t.gstTotal,
      roundOff: t.roundOff,
      grandTotal: t.grandTotal,
      paymentMode: raw.paymentMode,
      paidAmount:
        status === InvoiceStatus.CREDIT ? 0 : Number(raw.paidAmount) || 0,
      status,
      prescriptionRef: this.scheduled()
        ? {
            doctorName: raw.prescription.doctorName,
            prescriptionNo: raw.prescription.prescriptionNo,
          }
        : undefined,
    };
  }

  private validForCheckout(): boolean {
    this.form.markAllAsTouched();
    if (this.lineRows().length === 0) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.no.items'),
      });
      return false;
    }
    if (this.form.get('customerName')?.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.customer.required'),
      });
      return false;
    }
    // BR-SAL-03 — prescription mandatory for scheduled drugs.
    if (this.scheduled() && this.prescription.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.prescription.required'),
      });
      return false;
    }
    return true;
  }

  hold(): void {
    if (this.lineRows().length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.no.items'),
      });
      return;
    }
    const customerName =
      String(this.form.get('customerName')?.value ?? '').trim() ||
      this.translate.instant('app.label.walk.in');
    this.service.hold({
      ...this.buildPayload(InvoiceStatus.HELD),
      customerName,
    });
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.title.pos.billing'),
      detail: this.translate.instant('app.label.bill.held'),
    });
    setTimeout(() => this.router.navigate(['/sales']), 500);
  }

  clear(): void {
    this.lineRows.set([]);
    this.picker.reset({ medicineId: null, barcode: '' });
    this.form.reset({
      customerPhone: '',
      customerId: null,
      customerName: '',
      billDiscount: 0,
      paymentMode: PaymentModeConstant.CASH,
      paidAmount: null,
      prescription: { doctorName: '', prescriptionNo: '' },
    });
    this.recompute();
  }

  saveAndPrint(): void {
    if (!this.validForCheckout()) return;

    const mode = this.form.get('paymentMode')?.value as PaymentMode;
    const grand = this.totals().grandTotal;
    const paid = Number(this.form.get('paidAmount')?.value) || 0;

    // BR-SAL-07 — non-credit payment must fully cover the payable amount.
    if (mode !== PaymentModeConstant.CREDIT && paid < grand) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.payment.shortfall'),
      });
      return;
    }

    const status: SalesInvoiceStatus =
      mode === PaymentModeConstant.CREDIT
        ? InvoiceStatus.CREDIT
        : InvoiceStatus.PAID;
    const created = this.service.create(this.buildPayload(status));

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.pos.billing'),
      detail: this.translate.instant('app.label.invoice.generated', {
        no: created.invoiceNumber,
      }),
    });
    setTimeout(() => this.router.navigate(['/sales']), 700);
  }

  /**
   * Config-mode edits the plain row object directly. Recompute the derived
   * line total on save (and drop the row on delete), then re-emit the signal
   * so the cart totals refresh.
   */
  handleAction(event: { action: string; row: PosLineRow }): void {
    if (event.action === ActionConstant.SAVE_INIT && event.row) {
      event.row.lineTotal = +this.service
        .lineTotal({
          qty: Number(event.row.qty) || 0,
          mrp: Number(event.row.mrp) || 0,
          discountPct: Number(event.row.discountPct) || 0,
          gstSlab: Number(event.row.gstSlab) || 0,
        })
        .toFixed(2);
      this.lineRows.set([...this.lineRows()]);
      this.recompute();
    } else if (event.action === ActionConstant.DELETE && event.row) {
      this.lineRows.set(this.lineRows().filter((r) => r.id !== event.row.id));
      this.recompute();
    }
  }

  cancel(): void {
    this.router.navigate(['/sales']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
