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
import { Location } from '@angular/common';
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

/** One PO line as a plain table row for the config-driven edit table. */
interface PoLineRow {
  id: number;
  medicineId: number | null;
  medicineName: string;
  batchNo: string;
  expiryDate: string;
  qty: number;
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
  private readonly packUnitService = inject(PackUnitService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  editId: number | null = null;
  readonly status = signal<POStatus | null>(null);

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
    // not shown on the form — saved as the order date unless an older PO already has one
    expectedDate: [null as Date | null],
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
        field: 'medicineName',
        header: 'app.label.medicine',
        readonly: true,
        width: '16%',
      },
      {
        field: 'batchNo',
        header: 'app.label.batch.no',
        readonly: true,
        width: '9%',
      },
      {
        field: 'expiryDate',
        header: 'app.label.expiry.date',
        readonly: true,
        width: '9%',
      },
      {
        field: 'packLabel',
        header: 'app.label.pack.size',
        readonly: true,
        width: '13%',
      },
      {
        field: 'qty',
        header: 'app.label.quantity',
        type: 'number',
        min: 1,
        width: '6%',
      },
      {
        field: 'totalQty',
        header: 'app.label.total.quantity',
        readonly: true,
        width: '7%',
      },
      {
        field: 'rate',
        header: 'app.label.purchase.rate',
        type: 'number',
        min: 0,
        width: '10%',
      },
      {
        field: 'mrp',
        header: 'app.label.mrp',
        type: 'number',
        min: 0,
        width: '8%',
      },
      {
        field: 'gstSlab',
        header: 'app.label.gst.percent',
        type: 'dropdown',
        options: this.gstOptions,
        width: '8%',
      },
      {
        field: 'lineTotal',
        currency: true,
        header: 'app.label.line.total',
        type: 'tag',
        align: 'right',
        width: '14%',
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

  }

  private buildRow(item?: Partial<POItem>): PoLineRow {
    const qty = item?.qty ?? 1;
    const rate = item?.rate ?? null;
    const gstSlab = item?.gstSlab ?? 12;
    const unitsPerPack = item?.unitsPerPack ?? 1;
    return {
      id: this.nextId++,
      medicineId: item?.medicineId ?? null,
      medicineName: item?.medicineName ?? '',
      batchNo: item?.batchNo ?? '',
      expiryDate: item?.expiryDate ?? '',
      qty,
      packType: item?.packType ?? PurchasePackType.STRIP,
      packUnitId: item?.packUnitId ?? null,
      // older orders only have a pack type
      packLabel: item?.packLabel ?? String(item?.packType ?? ''),
      unitsPerPack,
      totalQty: (Number(qty) || 0) * unitsPerPack,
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
      mrp: [null as number | null, [Validators.required, Validators.min(0.01)]],
    },
    {
      validators: (g: AbstractControl) => {
        const rate = Number(g.get('rate')?.value) || 0;
        const mrp = Number(g.get('mrp')?.value) || 0;
        // MRP is the selling ceiling — it can't be below the purchase rate
        return rate && mrp && mrp < rate ? { mrpBelowRate: true } : null;
      },
    },
  );

  /** Pack sizes of the picked medicine. */
  readonly itemPackOptions = signal<SelectOption<number | string>[]>([]);

  constructor() {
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
  }

  /** Sellable units in one pack of the picked pack size (0 until one is picked). */
  get itemUnitsPerPack(): number {
    const id = this.itemForm.get('packUnitId')?.value as number | null;
    const unit = id != null ? this.packUnitService.getById(id) : undefined;
    return unit ? sellableUnitsPerPack(unit) : 0;
  }

  /** Total quantity = units per pack × number of packs. */
  get itemTotalQty(): number {
    return this.itemUnitsPerPack * (Number(this.itemForm.get('qty')?.value) || 0);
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

  addItem(): void {
    this.itemForm.reset({
      medicineId: null,
      packUnitId: null,
      rate: null,
      gstSlab: 12,
      batchNo: '',
      expiryDate: null,
      qty: 1,
      mrp: null,
    });
    this.itemForm.get('packUnitId')?.disable({ emitEvent: false });
    this.itemPackOptions.set([]);
    this.itemSubmitted.set(false);
    this.itemDialogOpen.set(true);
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
    this.lineRows.update((rows) => [
      ...rows,
      this.buildRow({
        medicineId: v.medicineId,
        medicineName: medicine ? `${medicine.brandName} (${medicine.genericName})` : '',
        dosageForm: medPack?.medicineType ?? medicine?.unitOfMeasure,
        barcode: medPack?.barcode || undefined,
        batchNo: String(v.batchNo ?? '').trim(),
        expiryDate: this.toIso(v.expiryDate),
        qty: Number(v.qty),
        packType: unit?.packType ?? PurchasePackType.STRIP,
        packUnitId: unit?.id,
        packLabel: unit ? packUnitLabel(unit) : '',
        unitsPerPack: unit ? sellableUnitsPerPack(unit) : 1,
        rate: Number(v.rate),
        mrp: Number(v.mrp),
        gstSlab: Number(v.gstSlab),
      }),
    ]);
    this.itemDialogOpen.set(false);
  }

  handleAction(event: { action: string; row: PoLineRow }): void {
    if (event.action === ActionConstant.DELETE) {
      this.lineRows.update((rows) => rows.filter((r) => r.id !== event.row.id));
      return;
    }
    // Config-mode edits the plain row object directly; recompute the
    // derived line total (and refresh the signal) whenever a row is saved.
    if (event.action === ActionConstant.SAVE_INIT && event.row) {
      event.row.totalQty = (Number(event.row.qty) || 0) * event.row.unitsPerPack;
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
        batchNo: row.batchNo || undefined,
        expiryDate: row.expiryDate || undefined,
        qty,
        packType: String(row.packType),
        packUnitId: row.packUnitId ?? undefined,
        packLabel: row.packLabel,
        unitsPerPack: row.unitsPerPack,
        totalQty: qty * row.unitsPerPack,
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
