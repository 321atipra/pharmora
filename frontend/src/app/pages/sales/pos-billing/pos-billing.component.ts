import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe, DecimalPipe, Location } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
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
import { TextareaModule } from 'primeng/textarea';
import { TagModule } from 'primeng/tag';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ActionConstant } from '@/core/constrains/action-constant';
import { SalesService } from '@/core/service/sales.service';
import { MedicineService } from '@/core/service/medicine.service';
import { CustomerService } from '@/core/service/customer.service';
import { DoctorService } from '@/core/service/doctor.service';
import { LookupService } from '@/core/service/lookup.service';
import { apiError } from '@/core/service/api.service';
import {
  PaymentMode,
  SaleBatch,
  SaleItem,
  SalesInvoice,
  SalesInvoiceStatus,
  SaveSaleRequest,
  ScheduleType,
} from '@/core/interface/sales.interface';
import { Customer, CustomerPurchase } from '@/core/interface/customer.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { BillTotals } from '@/core/interface/pos-billing.interface';
import { billTotals, formatQty, splitUnits } from '@/core/utils/bill-math';
import { InvoicePrintComponent } from '../invoice-print/invoice-print.component';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import {
  InvoiceStatus,
  PaymentModeConstant,
  ScheduleTypeConstant,
} from '@/core/constrains/sales.constant';

/** One cart line as a plain row rendered by the custom POS cart table. */
interface PosLineRow {
  id: number;
  medicineId: number;
  medicineName: string;
  genericName: string;
  /** Batch Inventory id the packs are taken from. */
  batchId?: number;
  batchNo: string;
  expiryDate: string;
  /** Pack sold and the other pack sizes in stock (switchable in the cart). */
  packUnitId?: number;
  packLabel: string;
  packOptions: { label: string; value: number }[];
  /** Printed MRP of the batch per pack; `mrp` below is the price charged per pack (GST incl). */
  printedMrp: number;
  /** Loose units on the batch — upper bound for the quantity. */
  stock: number;
  /** The batch stock formatted, e.g. "3 Strip + 5 Tablets". */
  stockLabel: string;
  /** Sellable units in one pack (1 for bottles / tubes). */
  unitsPerPack: number;
  /** e.g. "Strip". */
  packType: string;
  /** e.g. "Tablets" (the pack type when unitsPerPack is 1). */
  saleUnit: string;
  /** Selling price of one loose unit. */
  unitPrice: number;
  scheduleType: ScheduleType;
  /** Loose units sold = packQty * unitsPerPack + looseQty. */
  qty: number;
  /** Whole packs entered. */
  packQty: number;
  /** Loose units entered on top of the packs. */
  looseQty: number;
  /** Price per pack, GST included. */
  mrp: number;
  discountPct: number;
  gstSlab: number;
  /** Charged for the line, GST included, after the line discount. */
  lineTotal: number;
}

/** One quick-add chip under the item picker. */
interface QuickPick {
  id: number;
  label: string;
}

/** Aggregates for the "Today's Summary" footer card. */
interface DaySummary {
  sales: number;
  bills: number;
  customers: number;
  avgBill: number;
}

/** Icons for the built-in sale payment modes. */
const PAYMENT_MODE_ICONS: Readonly<Record<string, string>> = {
  [PaymentModeConstant.CASH]: 'pi pi-money-bill',
  [PaymentModeConstant.CARD]: 'pi pi-credit-card',
  [PaymentModeConstant.UPI]: 'pi pi-qrcode',
  [PaymentModeConstant.CREDIT]: 'pi pi-book',
};

@Component({
  selector: 'app-pos-billing',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    DatePipe,
    DecimalPipe,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    TagModule,
    IconFieldModule,
    InputIconModule,
    BreadcrumbsComponent,
    WrapSelectComponent,
    InvoicePrintComponent,
  ],
  templateUrl: './pos-billing.component.html',
  styleUrl: './pos-billing.component.scss',
})
export class PosBillingComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(SalesService);
  private readonly medicineService = inject(MedicineService);
  private readonly customerService = inject(CustomerService);
  private readonly doctorService = inject(DoctorService);
  private readonly lookupService = inject(LookupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly appDialogService = inject(AppDialogService);
  private readonly translate = inject(TranslateService);
  private readonly destroy$ = new Subject<void>();

  readonly viewMode = signal(false);
  readonly status = signal<SalesInvoiceStatus | null>(null);
  readonly invoiceNumber = signal<string>('');
  /** The saved bill shown on the view page (and printed). */
  readonly viewInvoice = signal<SalesInvoice | null>(null);
  readonly scheduled = signal(false);
  readonly showNote = signal(false);
  /** A save / hold is on its way to the server. */
  readonly saving = signal(false);
  /** Held bill recalled into the cart — saving updates it instead of adding a new bill. */
  private readonly recalledId = signal<number | null>(null);

  /** Registered customer resolved via phone lookup — null = walk-in form. */
  readonly customer = signal<Customer | null>(null);
  readonly lastPurchase = signal<CustomerPurchase | null>(null);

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

  /** Doctors for the Rx capture (active ones only can be picked on a new bill). */
  doctorOptions: SelectOption<number>[] = this.doctorService
    .getAll()
    .filter((d) => d.status === StatusConstant.ACTIVE)
    .map((d) => ({ label: d.name, value: d.id }));

  /** Quick-add chips — most recently sold medicines, padded with actives. */
  readonly quickPicks: QuickPick[] = this.buildQuickPicks();

  /**
   * Payment mode buttons: active SALE_PAYMENT_MODE values from the lookup
   * master (+ the bill's own mode, if since deactivated). Known modes keep
   * their icon; modes added in the master get a generic wallet icon.
   */
  get paymentModes(): { value: PaymentMode; label: string; icon: string }[] {
    return this.lookupService
      .optionsWith('SALE_PAYMENT_MODE', this.selectedPaymentMode)
      .map((o) => ({
        value: o.value,
        label: o.label,
        icon: PAYMENT_MODE_ICONS[o.value] ?? 'pi pi-wallet',
      }));
  }

  readonly quickCash: number[] = [200, 500, 1000];

  readonly totals = signal<BillTotals>({
    subTotal: 0,
    itemDiscount: 0,
    billDiscount: 0,
    taxableTotal: 0,
    gstTotal: 0,
    cgst: 0,
    sgst: 0,
    gstSummary: [],
    roundOff: 0,
    grandTotal: 0,
  });

  readonly daySummary = signal<DaySummary>({
    sales: 0,
    bills: 0,
    customers: 0,
    avgBill: 0,
  });

  /** Live change-to-return, never negative. */
  change(): number {
    const paid = Number(this.form.get('paidAmount')?.value) || 0;
    const grand = this.totals().grandTotal;
    return Math.max(0, +(paid - grand).toFixed(2));
  }

  /** Held bills available for recall (F7 / Recall popover). */
  heldBills(): SalesInvoice[] {
    return this.service
      .getAll()
      .filter(
        (i) => i.status === InvoiceStatus.HELD && i.id !== this.recalledId(),
      )
      .sort((a, b) => a.id - b.id);
  }

  readonly topSearch: FormControl = this.fb.control('');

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
    note: [''],
    prescription: this.fb.group({
      doctorId: [null as number | null],
      prescriptionNo: [''],
    }),
  });

  /** Cart lines rendered by the custom POS table. */
  readonly lineRows = signal<PosLineRow[]>([]);
  private nextLineId = 1;

  get prescription(): FormGroup {
    return this.form.get('prescription') as FormGroup;
  }

  get selectedPaymentMode(): PaymentMode {
    return this.form.get('paymentMode')?.value as PaymentMode;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.viewMode.set(true);
      const existing = this.service.getById(Number(idParam));
      if (existing) {
        this.viewInvoice.set(existing);
        this.status.set(existing.status);
        this.invoiceNumber.set(existing.invoiceNumber);
        this.form.patchValue({
          customerId: existing.customerId,
          customerName: existing.customerName,
          billDiscount: existing.billDiscount,
          paymentMode: existing.paymentMode,
          paidAmount: existing.paidAmount,
          prescription: {
            doctorId: existing.prescriptionRef?.doctorId ?? null,
            prescriptionNo: existing.prescriptionRef?.prescriptionNo ?? '',
          },
        });
        this.addDoctorOption(existing.prescriptionRef);
        if (existing.customerId) {
          this.resolveCustomer(existing.customerId);
        }
        this.lineRows.set(existing.items.map((it) => this.itemToRow(it)));
        this.form.disable();
        // opened from checkout with ?print=1 — open the print dialog once rendered
        if (this.route.snapshot.queryParamMap.get('print') === '1') {
          setTimeout(() => this.print(), 400);
        }
      }
    }

    this.refreshDaySummary();
    this.recompute();
    this.form.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.recompute());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Keyboard shortcuts ────────────────────────────────
  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (this.viewMode()) return;
    const actions: Record<string, () => void> = {
      F2: () => this.focusById('topSearch'),
      F3: () => this.focusById('barcode'),
      F4: () => this.focusById('paidAmount'),
      F6: () => void this.hold(),
      F7: () => this.recallLatest(),
      F8: () => this.save(),
      Escape: () => this.clear(),
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  private focusById(id: string): void {
    const host = document.getElementById(id);
    const target = host?.matches('input, textarea')
      ? (host as HTMLElement)
      : host?.querySelector<HTMLElement>('input, textarea, [tabindex]');
    target?.focus();
  }

  // ── Customer panel ────────────────────────────────────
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
      this.resolveCustomer(match.id);
      this.messageService.add({
        severity: 'success',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.label.customer.found', {
          name: match.name,
        }),
      });
    } else {
      this.form.patchValue({ customerId: null });
      this.customer.set(null);
      this.lastPurchase.set(null);
      this.messageService.add({
        severity: 'info',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.label.customer.not.found'),
      });
    }
  }

  /** Loads the rich customer panel data (loyalty, dues, last purchase). */
  private resolveCustomer(customerId: number): void {
    const found = this.customerService.getById(customerId) ?? null;
    this.customer.set(found);
    if (found) {
      this.lastPurchase.set(null);
      // purchase history is per customer on the server; failure just hides it
      void this.customerService
        .loadPurchases(found.id)
        .then((rows) => {
          if (this.customer()?.id !== found.id) return;
          const purchases = [...rows].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
          );
          this.lastPurchase.set(purchases[0] ?? null);
        })
        .catch(() => this.lastPurchase.set(null));
    } else {
      this.lastPurchase.set(null);
    }
  }

  /** Switch the rich panel back to the editable walk-in form. */
  editCustomer(): void {
    this.customer.set(null);
    this.lastPurchase.set(null);
    this.form.patchValue({ customerId: null });
  }

  initials(name: string): string {
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }

  isLoyal(customer: Customer): boolean {
    return customer.loyaltyPoints >= 200;
  }

  // ── Item entry ────────────────────────────────────────
  /** Top-bar search — Enter resolves by brand, generic name or barcode. */
  onTopSearch(): void {
    const term = String(this.topSearch.value ?? '')
      .trim()
      .toLowerCase();
    if (!term) return;
    const match = this.medicineService
      .getAll()
      .find(
        (m) =>
          m.status === StatusConstant.ACTIVE &&
          (m.brandName.toLowerCase().includes(term) ||
            m.genericName.toLowerCase().includes(term) ||
            m.barcode === term),
      );
    if (match) {
      this.addMedicineById(match.id);
      this.topSearch.setValue('');
    } else {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.label.customer.not.found'),
      });
    }
  }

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
    this.addMedicineById(medicineId);
    this.picker.reset({ medicineId: null, barcode: '' });
  }

  addQuick(pick: QuickPick): void {
    this.addMedicineById(pick.id);
  }

  /** Loose units of this batch still free after what the cart already takes from it. */
  private freeQty(batch: SaleBatch, exceptRowId?: number): number {
    const inCart = this.lineRows()
      .filter((r) => r.batchId === batch.batchId && r.id !== exceptRowId)
      .reduce((sum, r) => sum + r.qty, 0);
    return batch.availableQty - inCart;
  }

  /** BR-SAL-01 — earliest-expiry batch (optionally of one pack) with packs left. */
  private nextBatch(medicineId: number, packUnitId?: number, exceptRowId?: number): SaleBatch | undefined {
    return this.service
      .getSellableBatches(medicineId, packUnitId)
      .find((b) => this.freeQty(b, exceptRowId) > 0);
  }

  /** Pack sizes of a medicine that have sellable stock. */
  private packOptionsOf(medicineId: number): { label: string; value: number }[] {
    const seen = new Map<number, string>();
    for (const b of this.service.getSellableBatches(medicineId)) {
      if (b.packUnitId !== undefined && !seen.has(b.packUnitId)) {
        seen.set(b.packUnitId, b.packLabel ?? '');
      }
    }
    return [...seen].map(([value, label]) => ({ label, value }));
  }

  /** GST of the pack sold (pack configuration), else the medicine's rate. */
  private gstFor(medicineId: number, packUnitId?: number): number {
    const medicine = this.medicineService.getById(medicineId);
    return medicine?.packs?.find((p) => p.packUnitId === packUnitId)?.gstSlab ?? medicine?.gstSlab ?? 0;
  }

  /** Point a cart row at a batch: price, pack, expiry, stock and GST follow it. */
  private applyBatch(row: PosLineRow, batch: SaleBatch): void {
    row.batchId = batch.batchId;
    row.batchNo = batch.batchNo;
    row.expiryDate = batch.expiryDate;
    row.packUnitId = batch.packUnitId;
    row.packLabel = batch.packLabel ?? '';
    row.printedMrp = batch.mrp;
    row.mrp = batch.sellingPrice;
    row.stock = batch.availableQty;
    row.stockLabel = batch.qtyLabel;
    row.unitsPerPack = Math.max(1, batch.unitsPerPack);
    row.packType = batch.packType;
    row.saleUnit = batch.saleUnit;
    row.unitPrice = batch.unitPrice;
    row.gstSlab = this.gstFor(row.medicineId, batch.packUnitId);
  }

  /** Cart: switch a line to another pack size (earliest-expiry batch of that pack). */
  changePack(row: PosLineRow, event: Event): void {
    const packUnitId = Number((event.target as HTMLSelectElement).value);
    const batch = this.nextBatch(row.medicineId, packUnitId, row.id);
    if (!batch) return;
    // keep the same number of packs + loose units, within the new batch's stock
    const units = row.packQty * Math.max(1, batch.unitsPerPack) + row.looseQty;
    this.applyBatch(row, batch);
    this.setUnits(row, Math.min(Math.max(1, units), this.freeQty(batch, row.id)));
    this.refreshRow(row);
  }

  private addMedicineById(medicineId: number, packUnitId?: number): void {
    const medicine = this.medicineService.getById(medicineId);
    if (!medicine) return;

    // BR-SAL-01/02 — auto-select FEFO batch with packs left; block when none sellable.
    const batch = this.nextBatch(medicine.id, packUnitId);
    if (!batch) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.no.sellable.batch'),
      });
      return;
    }

    // Same medicine + batch already in the cart → bump quantity instead.
    const existing = this.lineRows().find(
      (r) => r.medicineId === medicine.id && r.batchNo === batch.batchNo,
    );
    if (existing) {
      this.incQty(existing);
      return;
    }

    const row: PosLineRow = {
      id: this.nextLineId++,
      medicineId: medicine.id,
      medicineName: medicine.brandName,
      genericName: medicine.genericName,
      batchNo: '',
      expiryDate: '',
      packLabel: '',
      packOptions: this.packOptionsOf(medicine.id),
      printedMrp: 0,
      stock: 0,
      stockLabel: '',
      unitsPerPack: 1,
      packType: '',
      saleUnit: '',
      unitPrice: 0,
      scheduleType: medicine.scheduleType as ScheduleType,
      qty: 1,
      packQty: 0,
      looseQty: 1,
      mrp: 0,
      discountPct: 0,
      gstSlab: 0,
      lineTotal: 0,
    };
    this.applyBatch(row, batch);
    // one whole pack by default (or what is left of the batch)
    this.setUnits(row, Math.min(row.unitsPerPack, this.freeQty(batch)));
    row.lineTotal = this.service.lineTotal(row);
    this.lineRows.set([...this.lineRows(), row]);
    this.recompute();
  }

  private buildQuickPicks(): QuickPick[] {
    const sellable = this.medicineService
      .getAll()
      .filter(
        (m) =>
          m.status === StatusConstant.ACTIVE &&
          !!this.service.getFefoBatch(m.id),
      );
    // Recently sold first (latest invoices), then pad with remaining actives.
    const recentIds: number[] = [];
    [...this.service.getAll()]
      .sort((a, b) => b.id - a.id)
      .forEach((inv) =>
        inv.items.forEach((it) => {
          if (!recentIds.includes(it.medicineId)) recentIds.push(it.medicineId);
        }),
      );
    const ordered = [
      ...recentIds
        .map((id) => sellable.find((m) => m.id === id))
        .filter((m): m is NonNullable<typeof m> => !!m),
      ...sellable.filter((m) => !recentIds.includes(m.id)),
    ];
    return ordered.slice(0, 8).map((m) => ({ id: m.id, label: m.brandName }));
  }

  // ── Cart table (live editing) ─────────────────────────
  /** Sets the line quantity in loose units and the packs + loose inputs from it. */
  private setUnits(row: PosLineRow, units: number): void {
    row.qty = units;
    const { packs, loose } = splitUnits(units, row.unitsPerPack);
    row.packQty = packs;
    row.looseQty = loose;
  }

  /** Loose units this line may take from its batch (other lines of the batch excluded). */
  private maxUnits(row: PosLineRow): number {
    const others = this.lineRows()
      .filter((r) => r.batchId === row.batchId && r.id !== row.id)
      .reduce((sum, r) => sum + r.qty, 0);
    return Math.max(0, row.stock - others);
  }

  /**
   * Packs or loose-units input changed: units = packs × unitsPerPack + loose,
   * capped at the batch stock and at least one unit.
   */
  onQtyInput(row: PosLineRow, part: 'pack' | 'loose', event: Event): void {
    const input = event.target as HTMLInputElement;
    const raw = Math.floor(Number(input.value));
    const value = Number.isFinite(raw) && raw > 0 ? raw : 0;
    const packs = part === 'pack' ? value : row.packQty;
    const loose = part === 'loose' ? value : row.looseQty;
    let units = packs * row.unitsPerPack + loose;
    const max = this.maxUnits(row);
    if (units > max) {
      units = max;
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.qty.exceeds.stock', {
          qty: row.stockLabel,
        }),
      });
    }
    this.setUnits(row, Math.max(1, units));
    // the inputs may already show the same bound value, so write it back directly
    input.value = String(part === 'pack' ? row.packQty : row.looseQty);
    this.refreshRow(row);
  }

  /** Adds one more pack (or what is left of the batch) to a line. */
  incQty(row: PosLineRow): void {
    if (row.qty >= this.maxUnits(row)) {
      // this batch is used up — continue from the next-expiring batch of the same pack
      if (this.nextBatch(row.medicineId, row.packUnitId)) {
        this.addMedicineById(row.medicineId, row.packUnitId);
        return;
      }
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.no.sellable.batch'),
      });
      return;
    }
    this.setUnits(row, Math.min(row.qty + row.unitsPerPack, this.maxUnits(row)));
    this.refreshRow(row);
  }

  onDiscountInput(row: PosLineRow, event: Event): void {
    const raw = Number((event.target as HTMLInputElement).value);
    row.discountPct = Math.min(100, Math.max(0, Number.isFinite(raw) ? raw : 0));
    this.refreshRow(row);
  }

  removeLine(row: PosLineRow): void {
    this.lineRows.set(this.lineRows().filter((r) => r.id !== row.id));
    this.recompute();
  }

  clearAll(): void {
    this.lineRows.set([]);
    this.recompute();
  }

  toggleNote(): void {
    this.showNote.update((v) => !v);
  }

  private refreshRow(row: PosLineRow): void {
    row.lineTotal = this.service.lineTotal(row);
    this.lineRows.set([...this.lineRows()]);
    this.recompute();
  }

  private itemToRow(item: SaleItem): PosLineRow {
    const medicine = this.medicineService.getById(item.medicineId);
    const batches = this.service.getSellableBatches(item.medicineId);
    const batch =
      batches.find((b) => b.batchId === item.batchId) ??
      batches.find((b) => b.batchNo === item.batchNo);
    const unitsPerPack = Math.max(1, item.unitsPerPack ?? batch?.unitsPerPack ?? 1);
    // a held bill reopened: units back into packs + loose for the inputs
    const { packs, loose } = splitUnits(item.qty, unitsPerPack);
    const row: PosLineRow = {
      id: this.nextLineId++,
      medicineId: item.medicineId,
      medicineName: item.medicineName,
      genericName: medicine?.genericName ?? '',
      batchId: item.batchId ?? batch?.batchId,
      batchNo: item.batchNo,
      expiryDate: item.expiryDate ?? batch?.expiryDate ?? '',
      packUnitId: item.packUnitId ?? batch?.packUnitId,
      packLabel: item.packLabel ?? batch?.packLabel ?? '',
      packOptions: this.packOptionsOf(item.medicineId),
      printedMrp: item.printedMrp ?? batch?.mrp ?? item.mrp,
      stock: batch?.availableQty ?? 0,
      stockLabel: batch?.qtyLabel ?? '',
      unitsPerPack,
      packType: item.packType ?? batch?.packType ?? '',
      saleUnit: item.saleUnit ?? batch?.saleUnit ?? '',
      unitPrice: Math.round((item.mrp / unitsPerPack) * 100) / 100,
      scheduleType: item.scheduleType,
      qty: item.qty,
      packQty: packs,
      looseQty: loose,
      mrp: item.mrp,
      discountPct: item.discountPct,
      gstSlab: item.gstSlab,
      lineTotal: 0,
    };
    // a saved bill keeps the server's figures; a recalled one is repriced live
    row.lineTotal = this.viewMode() ? item.lineTotal : this.service.lineTotal(row);
    return row;
  }

  /** The line quantity as text, e.g. "1 Strip + 5 Tablets". */
  qtyLabelOf(row: PosLineRow): string {
    return formatQty(row.qty, row.unitsPerPack, row.packType, row.saleUnit);
  }

  private recompute(): void {
    const rows = this.lineRows();
    const hasScheduled = rows.some(
      (r) =>
        r.scheduleType === ScheduleTypeConstant.H ||
        r.scheduleType === ScheduleTypeConstant.H1 ||
        r.scheduleType === ScheduleTypeConstant.X,
    );

    const saved = this.viewInvoice();
    if (saved) {
      // a saved bill shows exactly what the server stored
      this.totals.set({
        subTotal: saved.subTotal,
        itemDiscount: saved.itemDiscount,
        billDiscount: saved.billDiscount,
        taxableTotal: saved.taxableTotal,
        gstTotal: saved.gstTotal,
        cgst: saved.gstSummary.reduce((sum, g) => sum + g.cgst, 0),
        sgst: saved.gstSummary.reduce((sum, g) => sum + g.sgst, 0),
        gstSummary: saved.gstSummary,
        roundOff: saved.roundOff,
        grandTotal: saved.grandTotal,
      });
    } else {
      // prices include GST: the same maths the server runs when the bill is saved
      const billDiscount = Number(this.form.get('billDiscount')?.value) || 0;
      this.totals.set(
        billTotals(
          rows.map((r) => ({
            qty: Number(r.qty) || 0,
            rate: Number(r.mrp) || 0,
            unitsPerPack: r.unitsPerPack,
            discountPct: Number(r.discountPct) || 0,
            gstRate: Number(r.gstSlab) || 0,
          })),
          billDiscount,
        ),
      );
    }

    if (hasScheduled !== this.scheduled()) {
      this.scheduled.set(hasScheduled);
      this.syncPrescriptionValidators(hasScheduled);
    }
  }

  /** BR-SAL-03 — Rx capture becomes mandatory when a scheduled drug is present. */
  private syncPrescriptionValidators(required: boolean): void {
    const doctor = this.prescription.get('doctorId');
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

  // ── Payment ───────────────────────────────────────────
  setPaymentMode(mode: PaymentMode): void {
    this.form.patchValue({ paymentMode: mode });
  }

  setPaid(amount: number): void {
    this.form.patchValue({ paidAmount: amount });
  }

  setExact(): void {
    this.form.patchValue({ paidAmount: this.totals().grandTotal });
  }

  // ── Checkout ──────────────────────────────────────────
  /** Exactly what the API needs: it prices the lines and works out the totals itself. */
  private buildPayload(status: SaveSaleRequest['status']): SaveSaleRequest {
    const raw = this.form.getRawValue();
    const customerId = (raw.customerId as number | null) ?? null;
    return {
      status,
      customerId: customerId ?? undefined,
      customerName: customerId
        ? undefined
        : String(raw.customerName ?? '').trim() || undefined,
      doctorId: this.scheduled() ? (raw.prescription.doctorId ?? undefined) : undefined,
      prescriptionNo: this.scheduled()
        ? String(raw.prescription.prescriptionNo ?? '').trim() || undefined
        : undefined,
      paymentMode: raw.paymentMode,
      billDiscount: Number(raw.billDiscount) || 0,
      items: this.lineRows()
        .filter((r) => r.batchId !== undefined)
        .map((r) => ({
          batchId: r.batchId as number,
          qty: r.qty,
          discountPct: Number(r.discountPct) || 0,
        })),
    };
  }

  /** Shows the doctor of a saved bill even if they are no longer active. */
  private addDoctorOption(ref?: { doctorId: number | null; doctorName: string }): void {
    if (!ref?.doctorId || this.doctorOptions.some((o) => o.value === ref.doctorId)) return;
    this.doctorOptions = [...this.doctorOptions, { label: ref.doctorName, value: ref.doctorId }];
  }

  private toastError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.title.pos.billing'),
      detail: apiError(err),
    });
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
        detail: this.translate.instant('app.error.customer.name'),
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

  async hold(): Promise<void> {
    if (this.saving()) return;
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
    const payload = this.buildPayload(InvoiceStatus.HELD);
    if (!payload.customerId) payload.customerName = customerName;
    this.saving.set(true);
    try {
      await this.service.hold(payload, this.recalledId() ?? undefined);
    } catch (err) {
      this.toastError(err);
      return;
    } finally {
      this.saving.set(false);
    }
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.title.pos.billing'),
      detail: this.translate.instant('app.label.bill.held'),
    });
    this.clear();
    this.refreshDaySummary();
  }

  /** F7 — recall the most recently held bill straight into the cart. */
  recallLatest(): void {
    const last = this.heldBills().at(-1);
    if (!last) {
      this.messageService.add({
        severity: 'info',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.label.no.held.bills'),
      });
      return;
    }
    this.recall(last);
  }

  recall(invoice: SalesInvoice): void {
    this.clear();
    this.form.patchValue({
      customerId: invoice.customerId,
      customerName: invoice.customerName,
      paymentMode: invoice.paymentMode,
      billDiscount: invoice.billDiscount,
      prescription: {
        doctorId: invoice.prescriptionRef?.doctorId ?? null,
        prescriptionNo: invoice.prescriptionRef?.prescriptionNo ?? '',
      },
    });
    this.addDoctorOption(invoice.prescriptionRef);
    if (invoice.customerId) {
      this.resolveCustomer(invoice.customerId);
    }
    this.lineRows.set(invoice.items.map((it) => this.itemToRow(it)));
    // Saving this cart updates the held bill instead of creating a new one (BR-SAL-08/11).
    this.recalledId.set(invoice.id);
    this.recompute();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.pos.billing'),
      detail: this.translate.instant('app.label.bill.recalled', {
        no: invoice.invoiceNumber,
      }),
    });
  }

  exchange(): void {
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.title.pos.billing'),
      detail: this.translate.instant('app.label.exchange.pending'),
    });
  }

  clear(): void {
    this.recalledId.set(null);
    this.lineRows.set([]);
    this.picker.reset({ medicineId: null, barcode: '' });
    this.topSearch.setValue('');
    this.customer.set(null);
    this.lastPurchase.set(null);
    this.showNote.set(false);
    this.form.reset({
      customerPhone: '',
      customerId: null,
      customerName: '',
      billDiscount: 0,
      paymentMode: PaymentModeConstant.CASH,
      paidAmount: null,
      note: '',
      prescription: { doctorId: null, prescriptionNo: '' },
    });
    this.recompute();
  }

  /**
   * Single checkout button: check the bill, then ask whether to print.
   * Yes → save and print · No → save only · closing the dialog → keep editing.
   */
  save(): void {
    if (!this.canCheckout()) return;
    const ref = this.appDialogService.open(ConfirmDialogComponent, {
      styleClass: 'confirm-dialog primary',
      header: this.translate.instant('app.label.confirmation'),
      data: {
        headerIcon: 'pi pi-print',
        message: this.translate.instant('app.label.print.confirm'),
        submitButton: this.translate.instant('app.label.yes.print'),
        submitIcon: 'pi pi-print',
        cancelButton: this.translate.instant('app.label.no.just.save'),
        cancelIcon: 'pi pi-save',
      },
    });
    ref.onClose.pipe(takeUntil(this.destroy$)).subscribe((print: unknown) => {
      if (print === true || print === false) void this.checkout(print);
    });
  }

  /** All checkout rules, run before the print question is asked. */
  private canCheckout(): boolean {
    if (!this.validForCheckout()) return false;

    const mode = this.selectedPaymentMode;
    const grand = this.totals().grandTotal;
    const paid = Number(this.form.get('paidAmount')?.value) || 0;

    // BR-SAL-07 — non-credit payment must fully cover the payable amount.
    if (mode !== PaymentModeConstant.CREDIT && paid < grand) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.pos.billing'),
        detail: this.translate.instant('app.error.payment.shortfall'),
      });
      return false;
    }
    return true;
  }

  private async checkout(print: boolean): Promise<void> {
    if (this.saving()) return;
    const mode = this.selectedPaymentMode;
    const status =
      mode === PaymentModeConstant.CREDIT
        ? InvoiceStatus.CREDIT
        : InvoiceStatus.PAID;
    const payload = this.buildPayload(status);
    const heldId = this.recalledId();
    this.saving.set(true);
    let created: SalesInvoice;
    try {
      created = heldId
        ? await this.service.update(heldId, payload)
        : await this.service.create(payload);
    } catch (err) {
      this.toastError(err);
      return;
    } finally {
      this.saving.set(false);
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.pos.billing'),
      detail: this.translate.instant(
        print ? 'app.label.invoice.generated' : 'app.label.invoice.saved',
        { no: created.invoiceNumber },
      ),
    });
    this.refreshDaySummary();
    // "Yes, print" opens the saved bill and its print dialog
    setTimeout(
      () =>
        print
          ? this.router.navigate(['/sales/view', created.id], {
              queryParams: { print: 1 },
            })
          : this.router.navigate(['/sales']),
      700,
    );
  }

  /** Prints the A5 invoice (the print CSS hides everything else). */
  print(): void {
    window.print();
  }

  private refreshDaySummary(): void {
    const finalized = this.service
      .getAll()
      .filter(
        (i) =>
          i.status === InvoiceStatus.PAID || i.status === InvoiceStatus.CREDIT,
      );
    const sales = finalized.reduce((sum, i) => sum + i.grandTotal, 0);
    const bills = finalized.length;
    const customers = new Set(finalized.map((i) => i.customerName)).size;
    this.daySummary.set({
      sales: +sales.toFixed(2),
      bills,
      customers,
      avgBill: bills ? +(sales / bills).toFixed(2) : 0,
    });
  }

  cancel(): void {
    void this.router.navigate(['/sales']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
