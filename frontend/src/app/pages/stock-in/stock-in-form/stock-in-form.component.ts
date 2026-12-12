import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DecimalPipe, Location } from '@angular/common';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ActionConstant } from '@/core/constrains/action-constant';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { toIsoDate } from '@/core/service/category.service';
import { MedicineService } from '@/core/service/medicine.service';
import { PackUnitService } from '@/core/service/pack-unit.service';
import { SupplierService } from '@/core/service/supplier.service';
import { BatchService } from '@/core/service/batch.service';
import {
  acceptedOf,
  calcLine,
  calcSummary,
  StockInService,
} from '@/core/service/stock-in.service';
import { packUnitLabel, unitsPerPackLabel } from '@/core/interface/pack-unit.interface';
import { GstSlab, Medicine } from '@/core/interface/medicine.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import {
  SaveStockInRequest,
  StockIn,
  StockInBatch,
  StockInDiscountType,
  StockInLine,
  StockInLineTotals,
  StockInPaymentMode,
  StockInSummary,
} from '@/core/interface/stock-in.interface';

/** Replace one error key on a control, keeping its other errors. */
function setFlag(control: AbstractControl | null, key: string, on: boolean): void {
  if (!control) return;
  const rest = { ...(control.errors ?? {}) };
  delete rest[key];
  const next = on ? { ...rest, [key]: true } : rest;
  control.setErrors(Object.keys(next).length ? next : null);
}

const num = (v: unknown): number => Number(v) || 0;

/**
 * Batch allocation checks (BRD 7.2): expiry after manufacturing, some packs
 * received, rejected not more than received + free, selling price ≤ MRP.
 */
const batchValidator: ValidatorFn = (g: AbstractControl): ValidationErrors | null => {
  const mfg = g.get('mfgDate')?.value as Date | null;
  const exp = g.get('expiryDate')?.value as Date | null;
  setFlag(g.get('expiryDate'), 'beforeMfg', !!mfg && !!exp && exp <= mfg);
  const received = num(g.get('receivedQty')?.value);
  const free = num(g.get('freeQty')?.value);
  setFlag(g.get('receivedQty'), 'noQty', g.get('receivedQty')?.value !== null && received + free <= 0);
  setFlag(g.get('rejectedQty'), 'tooMany', num(g.get('rejectedQty')?.value) > received + free);
  const mrp = num(g.get('mrp')?.value);
  const selling = g.get('sellingPrice')?.value as number | null;
  setFlag(g.get('sellingPrice'), 'aboveMrp', selling !== null && mrp > 0 && selling > mrp);
  return null;
};

interface FormBatchValue extends Omit<StockInBatch, 'mfgDate' | 'expiryDate'> {
  mfgDate: Date | null;
  expiryDate: Date | null;
}
interface FormLineValue extends Omit<StockInLine, 'medicineName' | 'medicineCode' | 'packLabel' | 'batches' | 'medicineId' | 'packUnitId'> {
  medicineId: number | null;
  packUnitId: number | null;
  batches: FormBatchValue[];
}

/**
 * Stock-In — direct goods receipt from a supplier (BRD 4.2 – 6.2).
 * Purchase info → medicine lines (each split into batch allocations) →
 * summary and basic payment. Save Draft keeps it without touching stock;
 * Save & Stock-In posts it. A posted receipt opens read-only.
 */
@Component({
  selector: 'app-stock-in-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    DecimalPipe,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    TooltipModule,
    TagModule,
    DialogModule,
    BreadcrumbsComponent,
    WrapSelectComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './stock-in-form.component.html',
  styleUrl: './stock-in-form.component.scss',
})
export class StockInFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(StockInService);
  private readonly medicineService = inject(MedicineService);
  private readonly packUnitService = inject(PackUnitService);
  private readonly supplierService = inject(SupplierService);
  private readonly batchService = inject(BatchService);
  private readonly appDialogService = inject(AppDialogService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  /** The receipt being edited / viewed (undefined when new). */
  existing?: StockIn;
  /** Posted receipts are read-only. */
  viewOnly = false;
  submitted = false;
  readonly store = 'Main Store';
  readonly maxDate = new Date();

  supplierOptions: SelectOption<string | number>[] = this.buildSupplierOptions();
  readonly medicineOptions: SelectOption<string | number>[] = this.medicineService
    .getAll()
    .filter((m) => m.status === StatusConstant.ACTIVE && (m.packs?.length ?? 0) > 0)
    .map((m) => ({
      label: `${m.brandName}${m.strength ? ' ' + m.strength : ''} · ${this.medicineService.codeOf(m)}`,
      value: m.id,
    }));
  readonly gstOptions: SelectOption<string | number>[] = [0, 5, 12, 18, 28].map((r) => ({
    label: `${r}%`,
    value: r,
  }));
  readonly discountTypeOptions: SelectOption<string | number>[] = [
    { label: '%', value: 'Percent' },
    { label: '₹', value: 'Amount' },
  ];
  readonly paymentModeOptions: SelectOption<string | number>[] = (
    ['Cash', 'UPI', 'Bank Transfer', 'Card'] as StockInPaymentMode[]
  ).map((m) => ({ label: m, value: m }));

  readonly form: FormGroup = this.fb.group({
    supplierId: [null as number | null, Validators.required],
    invoiceNo: ['', [Validators.required, Validators.maxLength(40)]],
    invoiceDate: [new Date() as Date | null, Validators.required],
    receivedDate: [new Date() as Date | null, Validators.required],
    remarks: ['', Validators.maxLength(250)],
    lines: this.fb.array<FormGroup>([]),
    invoiceDiscount: [0, Validators.min(0)],
    additionalCharges: [0, Validators.min(0)],
    paymentMode: [null as string | null],
    amountPaid: [0, Validators.min(0)],
    paymentDate: [null as Date | null],
    paymentRef: ['', Validators.maxLength(40)],
    dueDate: [null as Date | null],
  });

  /** Live money per line and for the whole receipt. */
  readonly lineTotals = signal<StockInLineTotals[]>([]);
  readonly summary = signal<StockInSummary>(calcSummary([], 0, 0, 0));

  /** Barcode scan box — adds a line for the matching medicine pack. */
  scanCode = '';

  // quick Add Supplier dialog
  supplierDialog = false;
  newSupplier = { name: '', phone: '', gstin: '' };
  supplierSubmitted = false;

  get lines(): FormArray<FormGroup> {
    return this.form.get('lines') as FormArray<FormGroup>;
  }

  batchesOf(lineIndex: number): FormArray<FormGroup> {
    return this.lines.at(lineIndex).get('batches') as FormArray<FormGroup>;
  }

  get grnNumber(): string {
    return this.existing?.grnNumber ?? this.service.peekGrnNumber();
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    this.existing = idParam ? this.service.getById(Number(idParam)) : undefined;
    const s = this.existing;
    if (s) {
      this.form.patchValue({
        supplierId: s.supplierId,
        invoiceNo: s.invoiceNo,
        invoiceDate: this.toDate(s.invoiceDate),
        receivedDate: this.toDate(s.receivedDate),
        remarks: s.remarks,
        invoiceDiscount: s.invoiceDiscount,
        additionalCharges: s.additionalCharges,
        paymentMode: s.paymentMode,
        amountPaid: s.amountPaid,
        paymentDate: this.toDate(s.paymentDate),
        paymentRef: s.paymentRef,
        dueDate: this.toDate(s.dueDate),
      });
      s.lines.forEach((l) => this.lines.push(this.buildLine(l)));
      if (!this.supplierOptions.some((o) => o.value === s.supplierId)) {
        this.supplierOptions = [...this.supplierOptions, { label: s.supplierName, value: s.supplierId }];
      }
      this.viewOnly = s.status === 'Posted';
    }
    if (this.lines.length === 0) {
      this.lines.push(this.buildLine());
    }
    if (this.viewOnly) {
      this.form.disable({ emitEvent: false });
    }
    this.recalc();
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.recalc());
  }

  // ── Lines and batches ────────────────────────────────────
  private buildLine(l?: StockInLine): FormGroup {
    const line = this.fb.group({
      medicineId: [l?.medicineId ?? null, Validators.required],
      packUnitId: [{ value: l?.packUnitId || null, disabled: !l }, Validators.required],
      purchaseRate: [l?.purchaseRate ?? null, [Validators.required, Validators.min(0)]],
      discountType: [(l?.discountType ?? 'Percent') as StockInDiscountType],
      discountValue: [l?.discountValue ?? 0, Validators.min(0)],
      gstSlab: [l?.gstSlab ?? null, Validators.required],
      hsnCode: [l?.hsnCode ?? ''],
      batches: this.fb.array<FormGroup>(
        (l?.batches.length ? l.batches : [undefined]).map((b) => this.buildBatch(b)),
      ),
    });
    line
      .get('medicineId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((id: number | null) => {
        const medicine = id !== null ? this.medicineService.getById(id) : undefined;
        const pack = line.get('packUnitId');
        const packs = medicine?.packs ?? [];
        pack?.setValue(packs.length === 1 ? packs[0].packUnitId : null);
        if (medicine) pack?.enable({ emitEvent: false });
        else pack?.disable({ emitEvent: false });
        this.cdr.markForCheck();
      });
    line
      .get('packUnitId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((packUnitId: number | null) => {
        const medicine = this.medicineOf(line);
        const pack = medicine?.packs?.find((p) => p.packUnitId === packUnitId);
        if (pack) {
          line.patchValue({ gstSlab: pack.gstSlab, hsnCode: pack.hsnCode });
          const last = this.lastPurchase(medicine!.id, pack.packUnitId);
          if (last && line.get('purchaseRate')?.value === null) {
            line.get('purchaseRate')?.setValue(last.rate);
          }
        }
        this.cdr.markForCheck();
      });
    return line;
  }

  private buildBatch(b?: StockInBatch): FormGroup {
    return this.fb.group(
      {
        batchNo: [b?.batchNo ?? '', [Validators.required, Validators.maxLength(30)]],
        mfgDate: [this.toDate(b?.mfgDate)],
        expiryDate: [this.toDate(b?.expiryDate), Validators.required],
        mrp: [b?.mrp ?? null, [Validators.required, Validators.min(0.01)]],
        sellingPrice: [b?.sellingPrice ?? null, Validators.min(0)],
        barcode: [b?.barcode ?? '', Validators.maxLength(20)],
        rack: [b?.rack ?? '', Validators.maxLength(20)],
        receivedQty: [b?.receivedQty ?? null, [Validators.required, Validators.min(0)]],
        freeQty: [b?.freeQty ?? 0, Validators.min(0)],
        rejectedQty: [b?.rejectedQty ?? 0, Validators.min(0)],
      },
      { validators: batchValidator },
    );
  }

  addLine(): void {
    this.lines.push(this.buildLine());
  }

  removeLine(index: number): void {
    this.lines.removeAt(index);
  }

  addBatch(lineIndex: number): void {
    this.batchesOf(lineIndex).push(this.buildBatch());
  }

  removeBatch(lineIndex: number, batchIndex: number): void {
    this.batchesOf(lineIndex).removeAt(batchIndex);
  }

  /** Scan or type a pack barcode → add (or fill) a line for that medicine pack. */
  onScan(): void {
    const code = this.scanCode.trim();
    if (!code) return;
    const medicine = this.medicineService
      .getAll()
      .find(
        (m) =>
          m.status === StatusConstant.ACTIVE &&
          (m.packs ?? []).some((p) => p.barcode === code),
      );
    if (!medicine) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.label.stock.in'),
        detail: this.translate.instant('app.error.barcode.not.found', { code }),
      });
      return;
    }
    const pack = medicine.packs!.find((p) => p.barcode === code)!;
    const lastLine = this.lines.at(this.lines.length - 1);
    const target = lastLine && lastLine.get('medicineId')?.value === null ? lastLine : this.buildLine();
    if (target !== lastLine) this.lines.push(target);
    target.get('medicineId')?.setValue(medicine.id);
    target.get('packUnitId')?.setValue(pack.packUnitId);
    target.get('batches.0.barcode')?.setValue(code);
    this.scanCode = '';
    this.cdr.markForCheck();
  }

  // ── Display helpers ──────────────────────────────────────
  private medicineOf(line: AbstractControl): Medicine | undefined {
    const id = line.get('medicineId')?.value as number | null;
    return id !== null ? this.medicineService.getById(id) : undefined;
  }

  packOptionsFor(lineIndex: number): SelectOption<string | number>[] {
    const medicine = this.medicineOf(this.lines.at(lineIndex));
    return (medicine?.packs ?? []).map((p) => {
      const unit = this.packUnitService.getById(p.packUnitId);
      return { label: unit ? packUnitLabel(unit) : p.sku, value: p.packUnitId };
    });
  }

  /** Code · type · units per pack · current stock, shown under the medicine (BRD 5.1). */
  lineInfo(lineIndex: number): { code: string; type: string; units: string; stock: number } | null {
    const line = this.lines.at(lineIndex);
    const medicine = this.medicineOf(line);
    if (!medicine) return null;
    const packUnitId = line.get('packUnitId')?.value as number | null;
    const unit = packUnitId !== null ? this.packUnitService.getById(packUnitId) : undefined;
    return {
      code: this.medicineService.codeOf(medicine),
      type: medicine.unitOfMeasure,
      units: unit ? unitsPerPackLabel(unit) : '—',
      stock: this.batchService.stockOf(medicine.id, packUnitId ?? undefined),
    };
  }

  /** Last posted purchase of this medicine pack — rate history hint (BRD 6.4). */
  private lastPurchase(medicineId: number, packUnitId: number): { rate: number; supplier: string; date: string } | null {
    const posted = this.service
      .getAll()
      .filter((s) => s.status === 'Posted' && s.id !== this.existing?.id)
      .sort((a, b) => b.receivedDate.localeCompare(a.receivedDate));
    for (const s of posted) {
      const line = s.lines.find((l) => l.medicineId === medicineId && l.packUnitId === packUnitId);
      if (line) return { rate: line.purchaseRate, supplier: s.supplierName, date: s.receivedDate };
    }
    return null;
  }

  lastRateHint(lineIndex: number): { rate: number; supplier: string; date: string } | null {
    const line = this.lines.at(lineIndex);
    const medicineId = line.get('medicineId')?.value as number | null;
    const packUnitId = line.get('packUnitId')?.value as number | null;
    return medicineId !== null && packUnitId !== null ? this.lastPurchase(medicineId, packUnitId) : null;
  }

  acceptedFor(lineIndex: number, batchIndex: number): number {
    return acceptedOf(this.batchesOf(lineIndex).at(batchIndex).getRawValue() as StockInBatch);
  }

  /**
   * BRD 7.1 — the batch number already exists for this medicine with a
   * different pack, expiry or MRP: warn (it will be kept as a separate batch).
   */
  batchConflict(lineIndex: number, batchIndex: number): string | null {
    const line = this.lines.at(lineIndex);
    const medicineId = line.get('medicineId')?.value as number | null;
    const batch = this.batchesOf(lineIndex).at(batchIndex).getRawValue() as FormBatchValue;
    if (medicineId === null || !batch.batchNo?.trim()) return null;
    const expiry = batch.expiryDate ? toIsoDate(batch.expiryDate) : null;
    const packUnitId = line.get('packUnitId')?.value as number | null;
    const clash = this.batchService
      .findByBatchNo(medicineId, batch.batchNo)
      .find(
        (b) =>
          (expiry && b.expiryDate !== expiry) ||
          (batch.mrp && b.mrp !== batch.mrp) ||
          (packUnitId !== null && b.packUnitId !== undefined && b.packUnitId !== packUnitId),
      );
    return clash
      ? this.translate.instant('app.label.batch.conflict', {
          expiry: clash.expiryDate,
          mrp: clash.mrp,
        })
      : null;
  }

  /** BRD 7.2 — this supplier's invoice number is already recorded. */
  get duplicateInvoice(): StockIn | undefined {
    const supplierId = this.form.get('supplierId')?.value as number | null;
    const invoiceNo = (this.form.get('invoiceNo')?.value as string) ?? '';
    return supplierId !== null ? this.service.findInvoice(supplierId, invoiceNo, this.existing?.id) : undefined;
  }

  private recalc(): void {
    const lines = this.lines.controls.map((l) => this.lineMoney(l));
    this.lineTotals.set(lines.map(calcLine));
    const v = this.form.getRawValue();
    this.summary.set(calcSummary(lines, v.invoiceDiscount, v.additionalCharges, v.amountPaid));
  }

  private lineMoney(l: AbstractControl): Parameters<typeof calcLine>[0] {
    const v = l.getRawValue() as FormLineValue;
    return {
      purchaseRate: num(v.purchaseRate),
      discountType: v.discountType,
      discountValue: num(v.discountValue),
      gstSlab: num(v.gstSlab) as GstSlab,
      batches: v.batches.map((b) => ({ ...b, mfgDate: '', expiryDate: '' })),
    };
  }

  paymentSeverity(): 'success' | 'warn' | 'danger' {
    const s = this.summary().paymentStatus;
    return s === 'Paid' ? 'success' : s === 'Partially Paid' ? 'warn' : 'danger';
  }

  // ── Errors ───────────────────────────────────────────────
  hasError(field: string, error = 'required'): boolean {
    return this.submitted && !!this.form.get(field)?.hasError(error);
  }

  lineError(i: number, field: string, error = 'required'): boolean {
    return this.submitted && !!this.lines.at(i)?.get(field)?.hasError(error);
  }

  batchError(i: number, j: number, field: string, error = 'required'): boolean {
    return this.submitted && !!this.batchesOf(i).at(j)?.get(field)?.hasError(error);
  }

  /** Checks that need the receipt date or the totals. */
  private crossCheck(): void {
    const received = this.form.get('receivedDate')?.value as Date | null;
    this.lines.controls.forEach((_, i) =>
      this.batchesOf(i).controls.forEach((b) => {
        const exp = b.get('expiryDate')?.value as Date | null;
        setFlag(b.get('expiryDate'), 'expired', !!received && !!exp && exp <= received);
      }),
    );
    const s = this.summary();
    setFlag(this.form.get('amountPaid'), 'exceedsTotal', s.amountPaid > s.invoiceTotal);
    const invoiceDate = this.form.get('invoiceDate')?.value as Date | null;
    setFlag(this.form.get('receivedDate'), 'beforeInvoice', !!received && !!invoiceDate && received < invoiceDate);
  }

  // ── Save ─────────────────────────────────────────────────
  saveDraft(): void {
    this.submitted = true;
    if (this.form.get('supplierId')?.invalid) {
      this.form.get('supplierId')?.markAsTouched();
      this.toastInvalid('app.error.supplier.required');
      return;
    }
    const saved = this.service.saveDraft(this.payload(), this.existing?.id);
    this.form.markAsPristine();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.stock.in'),
      detail: this.translate.instant('app.label.stock.in.draft.saved', { grn: saved.grnNumber }),
    });
    setTimeout(() => this.router.navigate(['/stock-in']), 400);
  }

  saveAndPost(): void {
    this.submitted = true;
    this.recalc();
    this.crossCheck();
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.cdr.markForCheck();
      this.toastInvalid('app.error.invalid.form');
      return;
    }
    const s = this.summary();
    const packs = this.lineTotals().reduce((sum, t) => sum + t.acceptedQty, 0);
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog success',
        data: {
          header: this.translate.instant('app.label.save.stock.in'),
          headerIcon: 'fa-solid fa-truck-ramp-box',
          message: this.translate.instant('app.label.stock.in.confirm', {
            packs,
            lines: this.lines.length,
            total: s.invoiceTotal.toFixed(2),
          }),
          submitButton: this.translate.instant('app.label.save.stock.in'),
          submitIcon: 'pi pi-check',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => {
        const saved = this.service.post(this.payload(), this.existing?.id);
        this.form.markAsPristine();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.stock.in'),
          detail: this.translate.instant('app.label.stock.in.posted', { grn: saved.grnNumber }),
        });
        setTimeout(() => this.router.navigate(['/stock-in']), 400);
      },
    );
  }

  private toastInvalid(key: string): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.label.stock.in'),
      detail: this.translate.instant(key),
    });
  }

  private payload(): SaveStockInRequest {
    const v = this.form.getRawValue();
    const supplier = this.supplierService.getById(v.supplierId);
    const lines: StockInLine[] = (v.lines as FormLineValue[])
      .filter((l) => l.medicineId !== null)
      .map((l) => {
        const medicine = this.medicineService.getById(l.medicineId!);
        const unit = l.packUnitId !== null ? this.packUnitService.getById(l.packUnitId) : undefined;
        return {
          medicineId: l.medicineId!,
          medicineName: medicine?.brandName ?? '',
          medicineCode: medicine ? this.medicineService.codeOf(medicine) : '',
          packUnitId: l.packUnitId ?? 0,
          packLabel: unit ? packUnitLabel(unit) : '',
          purchaseRate: num(l.purchaseRate),
          discountType: l.discountType,
          discountValue: num(l.discountValue),
          gstSlab: num(l.gstSlab) as GstSlab,
          hsnCode: l.hsnCode,
          batches: l.batches.map((b) => ({
            batchNo: (b.batchNo ?? '').trim(),
            mfgDate: this.toIso(b.mfgDate),
            expiryDate: this.toIso(b.expiryDate),
            mrp: num(b.mrp),
            sellingPrice: b.sellingPrice ?? num(b.mrp),
            barcode: (b.barcode ?? '').trim(),
            rack: (b.rack ?? '').trim(),
            receivedQty: num(b.receivedQty),
            freeQty: num(b.freeQty),
            rejectedQty: num(b.rejectedQty),
          })),
        };
      });
    return {
      supplierId: v.supplierId,
      supplierName: supplier?.name ?? this.existing?.supplierName ?? '',
      invoiceNo: (v.invoiceNo ?? '').trim(),
      invoiceDate: this.toIso(v.invoiceDate),
      receivedDate: this.toIso(v.receivedDate),
      store: this.store,
      remarks: (v.remarks ?? '').trim(),
      lines,
      invoiceDiscount: num(v.invoiceDiscount),
      additionalCharges: num(v.additionalCharges),
      paymentMode: v.paymentMode,
      amountPaid: num(v.amountPaid),
      paymentDate: this.toIso(v.paymentDate),
      paymentRef: (v.paymentRef ?? '').trim(),
      dueDate: this.toIso(v.dueDate),
    };
  }

  // ── Quick Add Supplier ───────────────────────────────────
  openSupplierDialog(): void {
    this.newSupplier = { name: '', phone: '', gstin: '' };
    this.supplierSubmitted = false;
    this.supplierDialog = true;
  }

  get supplierNameInvalid(): boolean {
    return !this.newSupplier.name.trim();
  }

  get supplierPhoneInvalid(): boolean {
    return !/^[6-9]\d{9}$/.test(this.newSupplier.phone.trim());
  }

  saveSupplier(): void {
    this.supplierSubmitted = true;
    if (this.supplierNameInvalid || this.supplierPhoneInvalid) return;
    const created = this.supplierService.create({
      name: this.newSupplier.name.trim(),
      gstin: this.newSupplier.gstin.trim().toUpperCase(),
      drugLicenseNo: '',
      contactPerson: '',
      phone: this.newSupplier.phone.trim(),
      email: '',
      address: '',
      paymentTerm: 'Net 30',
      outstandingBalance: 0,
      status: 'Active',
      inUse: false,
    });
    this.supplierOptions = this.buildSupplierOptions();
    this.form.get('supplierId')?.setValue(created.id);
    this.supplierDialog = false;
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.supplier'),
      detail: this.translate.instant('app.label.supplier.added', { name: created.name }),
    });
  }

  private buildSupplierOptions(): SelectOption<string | number>[] {
    return this.supplierService
      .getAll()
      .filter((s) => s.status === 'Active')
      .map((s) => ({ label: s.name, value: s.id }));
  }

  // ── Navigation ───────────────────────────────────────────
  cancel(): void {
    if (this.viewOnly || !this.form.dirty) {
      this.router.navigate(['/stock-in']);
      return;
    }
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog warning',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
          message: this.translate.instant('app.label.discard.changes'),
          submitButton: this.translate.instant('app.label.discard'),
          submitIcon: 'pi pi-times',
          cancelButton: this.translate.instant('app.label.keep.editing'),
          cancelIcon: 'pi pi-pencil',
        },
      },
      () => this.router.navigate(['/stock-in']),
    );
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }

  private toDate(iso: string | undefined | null): Date | null {
    return iso ? new Date(`${iso}T00:00:00`) : null;
  }

  private toIso(date: Date | null | undefined): string {
    return date ? toIsoDate(new Date(date)) : '';
  }
}
