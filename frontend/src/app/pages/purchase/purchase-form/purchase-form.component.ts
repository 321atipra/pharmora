import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  DestroyRef,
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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import {
  PO_AUTO_APPROVE_LIMIT,
  PO_STORE_MANAGER_LIMIT,
  PurchaseService,
} from '@/core/service/purchase.service';
import { SupplierService } from '@/core/service/supplier.service';
import { StockInService } from '@/core/service/stock-in.service';
import { SaveStockInRequest, StockInLine } from '@/core/interface/stock-in.interface';
import { GstSlab } from '@/core/interface/medicine.interface';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { apiError } from '@/core/service/api.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { MedicineService } from '@/core/service/medicine.service';
import { LookupService } from '@/core/service/lookup.service';
import { PackUnitService } from '@/core/service/pack-unit.service';
import {
  packUnitLabel,
  sellableUnitsPerPack,
} from '@/core/interface/pack-unit.interface';
import {
  CreatePurchaseOrderRequest,
  POItem,
  POStatus,
} from '@/core/interface/purchase.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import {
  PurchaseOrderStatus,
  PurchasePackType,
} from '@/core/constrains/purchase.constant';

/** One PO line as shown in the Purchased Medicines grid. */
interface PoLineRow {
  id: number;
  medicineId: number | null;
  medicineName: string;
  /** Brand on the first line of the medicine cell, generic below it. */
  brandName: string;
  genericName: string;
  batchNo: string;
  mfgDate: string;
  expiryDate: string;
  /** Packs received (charged). */
  qty: number;
  /** Free units — loose tablets / bottles (not charged). */
  freeQty: number;
  /** Damaged units (not stocked). */
  damagedQty: number;
  packType: number | string;
  packUnitId: number | null;
  packLabel: string;
  unitsPerPack: number;
  totalQty: number;
  /** Purchase rate per pack. */
  rate: number | null;
  /** MRP per pack. */
  mrp: number | null;
  /** Selling price per unit. */
  sellingPrice: number | null;
  dosageForm?: string;
  barcode?: string;
  invoiceNo?: string;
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
    DialogModule,
    InputNumberModule,
    InputTextModule,
    BreadcrumbsComponent,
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
  private readonly stockInService = inject(StockInService);
  private readonly appDialogService = inject(AppDialogService);
  private readonly medicineService = inject(MedicineService);
  private readonly packUnitService = inject(PackUnitService);
  private readonly lookupService = inject(LookupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  editId: number | null = null;
  readonly status = signal<POStatus | null>(null);

  /** GST slabs from the lookup master (+ the item's current rate, if since deactivated). */
  readonly gstOptions = signal<SelectOption<number | string>[]>(this.lookupService.gstOptions(12));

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
    // not shown on the form — saved as the order date unless an older PO already has one
    expectedDate: [null as Date | null],
    invoiceNo: ['', Validators.maxLength(40)],
    remarks: [''],
  });

  /** PO lines (edited through the Add Stock popup). */
  readonly lineRows = signal<PoLineRow[]>([]);
  private nextId = 1;

  /** "2028-12-12" → "12-Dec-2028". */
  formatDate(iso: string): string {
    if (!iso) return '—';
    const d = this.fromIso(iso);
    if (!d) return iso;
    const m = d.toLocaleString('en-GB', { month: 'short' });
    return `${String(d.getDate()).padStart(2, '0')}-${m}-${d.getFullYear()}`;
  }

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
          orderDate: this.fromIso(existing.orderDate),
          expectedDate: this.fromIso(existing.expectedDate),
          invoiceNo: existing.invoiceNo ?? '',
          remarks: existing.remarks,
        });
        this.lineRows.set(existing.items.map((it) => this.buildRow(it)));
      }
    }

  }

  private buildRow(item?: Partial<POItem>): PoLineRow {
    const qty = item?.qty ?? 1;
    const freeQty = item?.freeQty ?? 0;
    const damagedQty = item?.damagedQty ?? 0;
    const rate = item?.rate ?? null;
    const gstSlab = item?.gstSlab ?? 12;
    const unitsPerPack = item?.unitsPerPack ?? 1;
    const medicine =
      item?.medicineId != null ? this.medicineService.getById(item.medicineId) : undefined;
    return {
      id: this.nextId++,
      medicineId: item?.medicineId ?? null,
      medicineName: item?.medicineName ?? '',
      brandName: medicine?.brandName ?? item?.medicineName ?? '',
      genericName: medicine?.genericName ?? '',
      batchNo: item?.batchNo ?? '',
      mfgDate: item?.mfgDate ?? '',
      expiryDate: item?.expiryDate ?? '',
      qty,
      freeQty,
      damagedQty,
      packType: item?.packType ?? PurchasePackType.STRIP,
      packUnitId: item?.packUnitId ?? null,
      // older orders only have a pack type
      packLabel: item?.packLabel ?? String(item?.packType ?? ''),
      unitsPerPack,
      totalQty: this.stockUnits(qty, freeQty, damagedQty, unitsPerPack),
      rate,
      mrp: item?.mrp ?? null,
      sellingPrice: item?.sellingPrice ?? null,
      dosageForm: item?.dosageForm,
      barcode: item?.barcode,
      invoiceNo: item?.invoiceNo,
      gstSlab,
      // rate is per pack: packs × rate, plus GST
      lineTotal: this.computeLineTotal(qty, rate, gstSlab),
    };
  }

  /** Units going into stock: received packs × units per pack + free units − damaged units. */
  private stockUnits(qty: number, free: number, damaged: number, unitsPerPack: number): number {
    const units = (Number(qty) || 0) * (unitsPerPack || 1) + (Number(free) || 0) - (Number(damaged) || 0);
    return Math.max(0, units);
  }

  /** A line the grid flags: no received packs, no rate, or MRP below the rate. */
  lineInvalid(r: PoLineRow): boolean {
    const rate = Number(r.rate) || 0;
    const mrp = Number(r.mrp) || 0;
    return r.qty < 1 || rate <= 0 || mrp <= 0 || mrp < rate;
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

  // ── Add Stock (Purchase) popup ───────────────────────────
  readonly itemDialogOpen = signal(false);
  readonly itemSubmitted = signal(false);

  readonly today = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  })();
  readonly expiryYearRange = `${new Date().getFullYear()}:${new Date().getFullYear() + 10}`;

  /** Prices in the popup are per unit (one tablet, one bottle). */
  readonly itemForm: FormGroup = this.fb.group(
    {
      // Medicine details
      medicineId: [null as number | null, Validators.required],
      packUnitId: [{ value: null as number | null, disabled: true }, Validators.required],
      // Rates (per unit)
      rate: [null as number | null, [Validators.required, Validators.min(0.01)]],
      gstSlab: [12 as number | null, Validators.required],
      // Batch & stock
      batchNo: ['', [Validators.required, Validators.maxLength(30)]],
      mfgDate: [
        null as Date | null,
        // made in the past, not in the future
        (c: AbstractControl) =>
          c.value instanceof Date && c.value > this.today ? { future: true } : null,
      ],
      expiryDate: [
        null as Date | null,
        [
          Validators.required,
          // an already-expired batch can't be bought
          (c: AbstractControl) =>
            c.value instanceof Date && c.value < this.today ? { expired: true } : null,
        ],
      ],
      qty: [1 as number | null, [Validators.required, Validators.min(1)]],
      freeQty: [0 as number | null, Validators.min(0)],
      damagedQty: [0 as number | null, Validators.min(0)],
      mrp: [null as number | null, [Validators.required, Validators.min(0.01)]],
    },
    {
      validators: (g: AbstractControl) => {
        const rate = Number(g.get('rate')?.value) || 0;
        const mrp = Number(g.get('mrp')?.value) || 0;
        // free and damaged are units; received is packs
        const packId = g.get('packUnitId')?.value as number | null;
        const unit = packId != null ? this.packUnitService.getById(packId) : undefined;
        const perPack = unit ? sellableUnitsPerPack(unit) : 1;
        const received =
          (Number(g.get('qty')?.value) || 0) * perPack + (Number(g.get('freeQty')?.value) || 0);
        const damaged = Number(g.get('damagedQty')?.value) || 0;
        const mfg = g.get('mfgDate')?.value;
        const exp = g.get('expiryDate')?.value;
        const errors: Record<string, boolean> = {};
        // MRP is the selling ceiling — it can't be below the purchase rate
        if (rate && mrp && mrp < rate) errors['mrpBelowRate'] = true;
        if (damaged > received) errors['damagedTooMany'] = true;
        if (mfg instanceof Date && exp instanceof Date && mfg >= exp) errors['mfgAfterExpiry'] = true;
        return Object.keys(errors).length ? errors : null;
      },
    },
  );

  /** Pack sizes of the picked medicine. */
  readonly itemPackOptions = signal<SelectOption<number | string>[]>([]);

  constructor() {
    // keep the item's rate in the GST list even when it is no longer an active slab
    this.itemForm
      .get('gstSlab')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((gst: number | string | null) =>
        this.gstOptions.set(this.lookupService.gstOptions(gst)),
      );

    // medicine → its pack sizes (picked when there is only one) and its GST slab
    this.itemForm
      .get('medicineId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((id: number | null) => {
        const m = id != null ? this.medicineService.getById(id) : undefined;
        const options = (m?.packs ?? [])
          .map((p) => this.packUnitService.getById(p.packUnitId))
          .filter((u) => !!u)
          .map((u) => ({ label: packUnitLabel(u!), value: u!.id }));
        this.itemPackOptions.set(options);
        const pack = this.itemForm.get('packUnitId');
        if (options.length) pack?.enable({ emitEvent: false });
        else pack?.disable({ emitEvent: false });
        pack?.setValue(options.length === 1 ? options[0].value : null);
        if (m) this.itemForm.get('gstSlab')?.setValue(m.gstSlab);
        this.cdr.markForCheck();
      });

    // quantities are counted against the pack size — locked until one is picked
    this.itemForm
      .get('packUnitId')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((packId: number | null) => {
        this.setQtyLocked(packId == null);
        this.cdr.markForCheck();
      });
  }

  private setQtyLocked(locked: boolean): void {
    for (const name of ['qty', 'freeQty', 'damagedQty']) {
      const c = this.itemForm.get(name);
      if (locked) c?.disable({ emitEvent: false });
      else c?.enable({ emitEvent: false });
    }
  }

  /** Sellable units in one pack of the picked pack size (0 until one is picked). */
  get itemUnitsPerPack(): number {
    const id = this.itemForm.get('packUnitId')?.value as number | null;
    const unit = id != null ? this.packUnitService.getById(id) : undefined;
    return unit ? sellableUnitsPerPack(unit) : 0;
  }

  /** Total quantity = units per pack × number of packs. */
  get itemTotalQty(): number {
    const { qty, freeQty, damagedQty } = this.itemForm.getRawValue();
    return this.itemUnitsPerPack ? this.stockUnits(qty, freeQty, damagedQty, this.itemUnitsPerPack) : 0;
  }

  /** The working shown in Total Quantity, e.g. "15 × 5 + 3 − 2 = 76". */
  get itemTotalWorking(): string {
    const units = this.itemUnitsPerPack;
    if (!units) return '—';
    const { qty, freeQty, damagedQty } = this.itemForm.getRawValue();
    let text = `${units} × ${Number(qty) || 0}`;
    if (Number(freeQty)) text += ` + ${Number(freeQty)}`;
    if (Number(damagedQty)) text += ` − ${Number(damagedQty)}`;
    return `${text} = ${this.itemTotalQty}`;
  }

  /** Purchase rate or MRP for one unit (one tablet, one bottle): pack price ÷ units per pack. */
  perUnit(field: 'rate' | 'mrp'): number | null {
    const price = Number(this.itemForm.get(field)?.value) || 0;
    const units = this.itemUnitsPerPack;
    return price && units ? Math.round((price / units) * 100) / 100 : null;
  }

  /** GST on one unit at the purchase rate. */
  get itemGstPerUnit(): number {
    const gst = Number(this.itemForm.get('gstSlab')?.value) || 0;
    return Math.round((this.perUnit('rate') ?? 0) * gst) / 100;
  }

  get itemGstSlab(): number {
    return Number(this.itemForm.get('gstSlab')?.value) || 0;
  }

  /** Live line total: packs × pack rate, plus GST. */
  get itemTotal(): number {
    const { qty, rate, gstSlab } = this.itemForm.getRawValue();
    return this.computeLineTotal(qty, rate, gstSlab);
  }

  itemError(field: string, error = 'required'): boolean {
    const control = this.itemForm.get(field);
    return !!control && control.hasError(error) && this.itemSubmitted();
  }

  /** Line being edited in the popup (null = adding a new one). */
  readonly editingLineId = signal<number | null>(null);

  addItem(): void {
    this.editingLineId.set(null);
    this.itemForm.reset({
      medicineId: null,
      packUnitId: null,
      rate: null,
      gstSlab: 12,
      batchNo: '',
      mfgDate: null,
      expiryDate: null,
      qty: 1,
      freeQty: 0,
      damagedQty: 0,
      mrp: null,
    });
    this.itemForm.get('packUnitId')?.disable({ emitEvent: false });
    this.setQtyLocked(true);
    this.itemPackOptions.set([]);
    this.itemSubmitted.set(false);
    this.itemDialogOpen.set(true);
  }

  /** Open the popup filled in with a line — batch, expiry, pack size and the rest can change. */
  editItem(row: PoLineRow): void {
    this.addItem();
    this.editingLineId.set(row.id);
    // the medicine first: it loads its pack sizes and GST slab
    this.itemForm.get('medicineId')?.setValue(row.medicineId);
    this.itemForm.patchValue({
      packUnitId: row.packUnitId,
      batchNo: row.batchNo,
      mfgDate: this.fromIso(row.mfgDate),
      expiryDate: this.fromIso(row.expiryDate),
      qty: row.qty,
      freeQty: row.freeQty,
      damagedQty: row.damagedQty,
      rate: row.rate,
      mrp: row.mrp,
      gstSlab: row.gstSlab,
    });
  }

  saveItem(): void {
    this.itemSubmitted.set(true);
    if (this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      return;
    }
    const v = this.itemForm.getRawValue();
    const medicine = this.medicineService.getById(v.medicineId);
    const unit = this.packUnitService.getById(v.packUnitId);
    const medPack = medicine?.packs?.find((x) => x.packUnitId === v.packUnitId);
    const line = this.buildRow({
        medicineId: v.medicineId,
        medicineName: medicine ? `${medicine.brandName} (${medicine.genericName})` : '',
        dosageForm: medPack?.medicineType ?? medicine?.unitOfMeasure,
        barcode: medPack?.barcode || undefined,
        batchNo: String(v.batchNo ?? '').trim(),
        mfgDate: this.toIso(v.mfgDate),
        expiryDate: this.toIso(v.expiryDate),
        qty: Number(v.qty),
        freeQty: Number(v.freeQty) || 0,
        damagedQty: Number(v.damagedQty) || 0,
        packType: unit?.packType ?? PurchasePackType.STRIP,
        packUnitId: unit?.id,
        packLabel: unit ? packUnitLabel(unit) : '',
        unitsPerPack: unit ? sellableUnitsPerPack(unit) : 1,
        rate: Number(v.rate),
        mrp: Number(v.mrp),
        gstSlab: Number(v.gstSlab),
      });
    const editingId = this.editingLineId();
    if (editingId === null) {
      this.lineRows.update((rows) => [...rows, line]);
    } else {
      // keep the line's place and id in the table
      this.lineRows.update((rows) =>
        rows.map((r) => (r.id === editingId ? { ...line, id: editingId } : r)),
      );
    }
    this.itemDialogOpen.set(false);
  }

  removeLine(id: number): void {
    this.lineRows.update((rows) => rows.filter((r) => r.id !== id));
  }

  get isEdit(): boolean {
    return this.editId !== null;
  }

  get isApprovable(): boolean {
    // the API approves draft orders (there is no separate Pending Approval step)
    return this.isEdit && this.status() === StatusConstant.DRAFT;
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

  /** Date → "yyyy-mm-dd" in local time (toISOString would shift a day in IST). */
  /** "yyyy-mm-dd" → local Date (new Date("yyyy-mm-dd") is UTC). */
  private fromIso(iso: string | null | undefined): Date | null {
    const [y, m, d] = (iso ?? '').slice(0, 10).split('-').map(Number);
    return y && m && d ? new Date(y, m - 1, d) : null;
  }

  private toIso(value: unknown): string {
    if (value instanceof Date) {
      const m = String(value.getMonth() + 1).padStart(2, '0');
      const d = String(value.getDate()).padStart(2, '0');
      return `${value.getFullYear()}-${m}-${d}`;
    }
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
        batchNo: row.batchNo || undefined,
        mfgDate: row.mfgDate || undefined,
        expiryDate: row.expiryDate || undefined,
        qty,
        freeQty: row.freeQty,
        damagedQty: row.damagedQty,
        packType: String(row.packType),
        packUnitId: row.packUnitId ?? undefined,
        packLabel: row.packLabel,
        unitsPerPack: row.unitsPerPack,
        totalQty: this.stockUnits(qty, row.freeQty, row.damagedQty, row.unitsPerPack),
        rate,
        mrp: row.mrp != null ? Number(row.mrp) || 0 : undefined,
        sellingPrice: row.sellingPrice != null ? Number(row.sellingPrice) || 0 : undefined,
        dosageForm: row.dosageForm,
        barcode: row.barcode,
        invoiceNo: row.invoiceNo,
        gstSlab,
        lineTotal: this.computeLineTotal(qty, rate, gstSlab),
      };
    });
    return {
      supplierId: raw.supplierId,
      supplierName: supplier?.name ?? '',
      orderDate: this.toIso(raw.orderDate),
      expectedDate: this.toIso(raw.expectedDate ?? raw.orderDate),
      status,
      items,
      subTotal: 0,
      gstTotal: 0,
      grandTotal: 0,
      invoiceNo: String(raw.invoiceNo ?? '').trim() || undefined,
      remarks: raw.remarks ?? '',
      approvedBy,
    };
  }

  /** Set on the first Save press; until then no field errors are shown. */
  readonly submitted = signal(false);

  onSubmit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (
      this.form.invalid ||
      this.lineRows().length === 0 ||
      this.lineRows().some((r) => this.lineInvalid(r))
    ) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.purchase.order'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    // Saving a purchase is the stock-in: confirm, since posted stock can't be edited.
    const packs = this.lineRows().reduce((n, r) => n + (Number(r.qty) || 0), 0);
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog primary',
        data: {
          header: this.translate.instant('app.label.save.stock.in'),
          headerIcon: 'pi pi-truck',
          message: this.translate.instant('app.label.stock.in.confirm', {
            packs,
            lines: this.lineRows().length,
            total: this.totals().grandTotal.toFixed(2),
          }),
          submitButton: this.translate.instant('app.label.save.stock.in'),
          submitIcon: 'pi pi-check',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => void this.saveAndStockIn(),
    );
  }

  /** Draft stock-in left behind when posting failed — reused on the next try. */
  private stockInDraftId: number | undefined;
  readonly saving = signal(false);

  /**
   * Save & Stock-In: saves the order (draft), approves it, then saves and
   * posts a stock-in against it. Stock, ledgers and the order status change
   * on the server; on a failure nothing is shown as done and a retry picks
   * up from the step that failed.
   */
  private async saveAndStockIn(): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    try {
      const payload = this.buildPayload(
        PurchaseOrderStatus.RECEIVED as POStatus,
        this.translate.instant('app.label.purchase.officer'),
      );
      let order = this.editId !== null ? this.service.getById(this.editId) : undefined;
      if (!order) {
        order = await this.service.create(payload);
        this.editId = order.id;
      } else if (order.status === StatusConstant.DRAFT) {
        order = await this.service.update(order.id, payload);
      }
      if (order.status === StatusConstant.DRAFT) {
        order = await this.service.approve(order.id);
      }
      this.status.set(order.status);

      const draft = await this.stockInService.saveDraft(
        this.buildStockIn(order.id, order.poNumber),
        this.stockInDraftId,
      );
      this.stockInDraftId = draft.id;
      const grn = await this.stockInService.postDraft(draft.id);
      this.stockInDraftId = undefined;
      this.status.set(this.service.getById(order.id)?.status ?? (PurchaseOrderStatus.RECEIVED as POStatus));

      this.messageService.add({
        severity: 'success',
        summary: this.translate.instant('app.title.purchase.order'),
        detail: this.translate.instant('app.label.po.stocked', { po: order.poNumber, grn: grn.grnNumber }),
      });
      setTimeout(() => this.router.navigate(['/purchase']), 600);
    } catch (err) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.purchase.order'),
        detail: apiError(err),
      });
    } finally {
      this.saving.set(false);
      this.cdr.markForCheck();
    }
  }

  /** The order's lines as a Stock-In receipt (quantities in packs). */
  private buildStockIn(purchaseOrderId: number, poNumber: string): SaveStockInRequest {
    const raw = this.form.getRawValue();
    const supplier = this.supplierService.getById(raw.supplierId);
    const lines: StockInLine[] = this.lineRows().map((r) => {
      const medicine = r.medicineId != null ? this.medicineService.getById(r.medicineId) : undefined;
      const perPack = r.unitsPerPack || 1;
      return {
        medicineId: r.medicineId as number,
        medicineName: medicine?.brandName ?? r.brandName,
        medicineCode: medicine ? this.medicineService.codeOf(medicine) : '',
        packUnitId: r.packUnitId ?? 0,
        packLabel: r.packLabel,
        purchaseRate: Number(r.rate) || 0,
        discountType: 'Percent',
        discountValue: 0,
        gstSlab: (Number(r.gstSlab) || 0) as GstSlab,
        // the server falls back to the HSN code of the medicine pack
        hsnCode: medicine?.hsnCode ?? '',
        batches: [
          {
            batchNo: r.batchNo,
            mfgDate: r.mfgDate,
            expiryDate: r.expiryDate,
            mrp: Number(r.mrp) || 0,
            sellingPrice: Number(r.mrp) || 0,
            barcode: r.barcode ?? '',
            rack: '',
            receivedQty: Number(r.qty) || 0,
            // free / damaged are loose units — stock is kept in whole packs
            freeQty: Math.round((Number(r.freeQty) || 0) / perPack),
            rejectedQty: Math.round((Number(r.damagedQty) || 0) / perPack),
          },
        ],
      };
    });
    const date = this.toIso(raw.orderDate);
    return {
      supplierId: raw.supplierId,
      supplierName: supplier?.name ?? '',
      purchaseOrderId,
      invoiceNo: String(raw.invoiceNo ?? '').trim() || poNumber,
      invoiceDate: date,
      receivedDate: date,
      store: 'Main Store',
      remarks: String(raw.remarks ?? '').trim(),
      lines,
      invoiceDiscount: 0,
      additionalCharges: 0,
      paymentMode: null,
      amountPaid: 0,
      paymentDate: '',
      paymentRef: '',
      dueDate: '',
    };
  }

  async approve(): Promise<void> {
    if (this.editId === null) return;
    const band = this.approvalBand();
    const approver =
      band === 'owner'
        ? this.translate.instant('app.label.owner')
        : this.translate.instant('app.label.store.manager');
    try {
      const order = await this.service.approve(this.editId, approver);
      this.status.set(order.status);
      this.messageService.add({
        severity: 'success',
        summary: this.translate.instant('app.title.purchase.order'),
        detail: this.translate.instant('app.label.po.approved'),
      });
      setTimeout(() => this.router.navigate(['/purchase']), 400);
    } catch (err) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.purchase.order'),
        detail: apiError(err),
      });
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
