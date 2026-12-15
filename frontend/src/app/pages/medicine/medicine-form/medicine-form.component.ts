import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  inject,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Location } from '@angular/common';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapMultiSelectComponent } from '@/core/shared/wrap-multi-select/wrap-multi-select.component';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ActionConstant } from '@/core/constrains/action-constant';
import { MedicineService } from '@/core/service/medicine.service';
import { CompositionService } from '@/core/service/composition.service';
import { CategoryService } from '@/core/service/category.service';
import { PackUnitService } from '@/core/service/pack-unit.service';
import {
  PackUnit,
  packUnitLabel,
  sellableUnitsPerPack,
  unitsPerPackLabel,
} from '@/core/interface/pack-unit.interface';
import {
  CreateMedicineRequest,
  GstSlab,
  Medicine,
  MedicinePack,
  MedicineStatus,
  PackType,
  PrescriptionRequired,
} from '@/core/interface/medicine.interface';
import { Category } from '@/core/interface/category.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import {
  MedicinePackType,
  MedicinePrescriptionRequired,
  MedicineScheduleType,
  MEDICINE_TYPES,
  MEDICINE_TYPE_UNITS,
} from '@/core/constrains/medicine.constant';

interface PackRowValue {
  medicineType: string;
  packUnitId: number | null;
  sku: string;
  barcode: string;
  hsnCode: string;
}

interface MedicineFormValue {
  category: string;
  subCategory: string;
  brandName: string;
  compositions: string[];
  manufacturer: string;
  prescriptionRequired: PrescriptionRequired;
  packs: PackRowValue[];
}

/** Base units allowed for a medicine type (null = any). */
function unitsFor(type: string | null): readonly string[] | null {
  return (type && MEDICINE_TYPE_UNITS[type]) || null;
}

/** "Paracetamol + Caffeine" ⇄ ['Paracetamol', 'Caffeine'] — stored joined in genericName. */
function splitComposition(value: string | undefined): string[] {
  return (value ?? '')
    .split('+')
    .map((s) => s.trim())
    .filter(Boolean);
}

function joinComposition(items: string[] | null | undefined): string {
  return (items ?? []).join(' + ');
}

/** Sorted, de-duplicated types of a saved medicine's packs — for duplicate comparisons. */
function typesOf(m: Medicine): string {
  const types = m.packs?.length
    ? m.packs.map((p) => p.medicineType ?? m.unitOfMeasure)
    : [m.unitOfMeasure];
  return [...new Set(types.map((t) => norm(t)))].sort((a, b) => a.localeCompare(b)).join('|');
}

function typesOfRows(rows: PackRowValue[]): string {
  return [...new Set(rows.map((r) => norm(r.medicineType)))].sort((a, b) => a.localeCompare(b)).join('|');
}

/** Lower-cased, trimmed — for duplicate comparisons. */
function norm(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/** Replace one error key on a control, keeping its other errors. */
function setFlag(control: AbstractControl | null, key: string, on: boolean): void {
  if (!control) return;
  const rest = { ...(control.errors ?? {}) };
  delete rest[key];
  const next = on ? { ...rest, [key]: true } : rest;
  control.setErrors(Object.keys(next).length ? next : null);
}

/**
 * Pack rows: each pack must fit its row's type (a Tablet is never ml) and the
 * same type + pack size is picked only once.
 */
function packsValidator(packs: PackUnitService): ValidatorFn {
  return (form: AbstractControl): ValidationErrors | null => {
    const rows = (form.get('packs') as FormArray<FormGroup> | null)?.controls ?? [];
    const seen = new Set<string>();
    for (const row of rows) {
      const control = row.get('packUnitId');
      const type = row.get('medicineType')?.value as string | null;
      const allowed = unitsFor(type);
      const id = control?.value as number | null;
      const unit = id !== null ? (packs.getById(id)?.baseUnit ?? null) : null;
      const wrongType = !!unit && !!allowed && !allowed.includes(unit);
      const key = `${type}|${id}`;
      const duplicate = id !== null && seen.has(key);
      if (id !== null) seen.add(key);
      setFlag(control, 'wrongType', wrongType);
      setFlag(control, 'duplicate', duplicate);
    }
    return null;
  };
}

/**
 * Add / Edit Medicine (BRD 3.1 / 3.2).
 *  Medicine details — code (auto), category › sub-category, brand name,
 *  composition, manufacturer, prescription required.
 *  Pack configuration rows carry the medicine type (Tablet, Syrup…).
 *  Pack configuration — repeatable rows: pack size (units per pack + base unit
 *  from the Pack Size master), SKU (auto), barcode, HSN, GST.
 * Supplier, invoice, purchase rate, batch, expiry and quantity are entered at Stock-In.
 */
@Component({
  selector: 'app-medicine-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    TooltipModule,
    BreadcrumbsComponent,
    WrapSelectComponent,
    WrapMultiSelectComponent,
  ],
  templateUrl: './medicine-form.component.html',
  styleUrl: './medicine-form.component.scss',
})
export class MedicineFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(MedicineService);
  private readonly compositionService = inject(CompositionService);
  private readonly categoryService = inject(CategoryService);
  private readonly packUnitService = inject(PackUnitService);
  private readonly appDialogService = inject(AppDialogService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  /** The medicine being edited (undefined when adding). */
  private existing?: Medicine;
  /** Errors show only after the first Save attempt. */
  submitted = false;

  categoryOptions: SelectOption<string | number>[] = this.categoryService
    .getCategories()
    .filter((c) => c.status === StatusConstant.ACTIVE)
    .map((c) => ({ label: c.name, value: c.name }));
  subCategoryOptions: SelectOption<string | number>[] = [];
  /** Composition picker: common generics + every ingredient already used on a medicine. */
  compositionOptions: SelectOption<string | number>[] = this.buildCompositionOptions();

  readonly typeOptions: SelectOption<string | number>[] = MEDICINE_TYPES.map((t) => ({
    label: t,
    value: t,
  }));
  readonly yesNoOptions: SelectOption<string | number>[] = [
    { label: 'Yes', value: MedicinePrescriptionRequired.YES },
    { label: 'No', value: MedicinePrescriptionRequired.NO },
  ];

  /** Current GST of the chosen sub-category — shown under Sub-Category and applied to every pack. */
  gstInfo: { rate: number; since: string } | null = null;

  readonly form: FormGroup = this.fb.group(
    {
      category: [null as string | null, Validators.required],
      subCategory: [{ value: null as string | null, disabled: true }, Validators.required],
      brandName: ['', [Validators.required, Validators.maxLength(120)]],
      compositions: [[] as string[]],
      manufacturer: ['', Validators.maxLength(120)],
      prescriptionRequired: [null as string | null, Validators.required],
      packs: this.fb.array<FormGroup>([]),
    },
    { validators: packsValidator(this.packUnitService) },
  );

  get packs(): FormArray<FormGroup> {
    return this.form.get('packs') as FormArray<FormGroup>;
  }

  get isEdit(): boolean {
    return !!this.existing;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    this.existing = idParam ? this.service.getById(Number(idParam)) : undefined;
    const m = this.existing;
    if (m) {
      this.form.patchValue({
        category: m.category,
        subCategory: m.subCategory || null,
        brandName: m.brandName,
        compositions: splitComposition(m.genericName),
        manufacturer: m.manufacturer,
        prescriptionRequired: m.prescriptionRequired,
      });
      this.compositionOptions = this.buildCompositionOptions(splitComposition(m.genericName));
      if (!this.categoryOptions.some((o) => o.value === m.category)) {
        this.categoryOptions = [...this.categoryOptions, { label: m.category, value: m.category }];
      }
      // packs saved before the type moved onto the pack take the medicine's type
      const legacyType = MEDICINE_TYPES.includes(m.unitOfMeasure) ? m.unitOfMeasure : undefined;
      if (m.packs?.length) {
        m.packs.forEach((p) =>
          this.packs.push(this.buildPack({ ...p, medicineType: p.medicineType ?? legacyType })),
        );
      } else {
        // saved before pack configuration existed — start from its medicine-level values
        this.packs.push(
          this.buildPack({
            medicineType: legacyType,
            packUnitId: null,
            sku: '',
            barcode: m.barcode,
            hsnCode: m.hsnCode,
          }),
        );
      }
    } else {
      this.packs.push(this.buildPack());
    }

    this.loadSubCategories(false);
    this.refreshGst();
    this.form
      .get('category')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadSubCategories(true));
    this.form
      .get('subCategory')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refreshGst());
  }

  // ── Composition ──────────────────────────────────────────
  private buildCompositionOptions(extra: string[] = []): SelectOption<string | number>[] {
    const names = new Map<string, string>();
    const add = (name: string): void => {
      const key = name.trim().toLowerCase();
      if (key && !names.has(key)) names.set(key, name.trim());
    };
    this.compositionService.activeNames().forEach(add);
    this.service.getAll().forEach((m) => splitComposition(m.genericName).forEach(add));
    extra.forEach(add);
    return [...names.values()]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ label: name, value: name }));
  }

  // ── Pack rows ────────────────────────────────────────────
  private buildPack(
    p?: Partial<Omit<MedicinePack, 'packUnitId'>> & { packUnitId: number | null },
  ): FormGroup {
    const row = this.fb.group({
      medicineType: [p?.medicineType ?? null, Validators.required],
      packUnitId: [p?.packUnitId ?? null, Validators.required],
      // not shown — kept so saved values survive an edit (SKU auto, barcode at stock-in)
      sku: [p?.sku ?? ''],
      barcode: [p?.barcode ?? ''],
      hsnCode: [p?.hsnCode ?? ''],
    });
    // changing the type always resets the pack size — pick it again for the new type
    row
      .get('medicineType')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        row.get('packUnitId')?.setValue(null);
        this.cdr.markForCheck();
      });
    return row;
  }

  addPack(): void {
    this.packs.push(this.buildPack());
  }

  removePack(index: number): void {
    this.packs.removeAt(index);
  }

  private packOf(id: number | null): PackUnit | undefined {
    return id !== null ? this.packUnitService.getById(id) : undefined;
  }

  /** Pack sizes that fit a row's medicine type. */
  packOptionsFor(index: number): SelectOption<string | number>[] {
    const type = this.packs.at(index)?.get('medicineType')?.value as string | null;
    if (!type) return [];
    const allowed = unitsFor(type);
    return this.packUnitService
      .getAll()
      .filter((u) => !allowed || allowed.includes(u.baseUnit))
      .map((u) => ({ label: packUnitLabel(u), value: u.id }));
  }

  /** "10 Tablets" — units per pack and base unit of a row's pack size. */
  unitsPerPack(index: number): string {
    const pack = this.packOf(this.packs.at(index)?.get('packUnitId')?.value as number | null);
    return pack ? unitsPerPackLabel(pack) : '';
  }

  // ── Category / sub-category / GST ────────────────────────
  private findCategory(): Category | undefined {
    const name = this.form.get('category')?.value as string | null;
    return this.categoryService.getCategories().find((c) => c.name === name);
  }

  private findSubCategory(): Category | undefined {
    const category = this.findCategory();
    const name = this.form.get('subCategory')?.value as string | null;
    return category
      ? this.categoryService.getChildren(category.id).find((c) => c.name === name)
      : undefined;
  }

  private loadSubCategories(userChange: boolean): void {
    const sub = this.form.get('subCategory');
    const category = this.findCategory();
    const options = category
      ? this.categoryService
          .getChildren(category.id)
          .filter((c) => c.status === StatusConstant.ACTIVE)
          .map((c) => ({ label: c.name, value: c.name }))
      : [];
    const current = sub?.value as string | null;
    if (!userChange && current && !options.some((o) => o.value === current)) {
      options.push({ label: current, value: current });
    }
    this.subCategoryOptions = options;
    if (userChange) {
      sub?.setValue(null); // BRD 3.3 — changing Category clears Subcategory
    }
    if (this.form.get('category')?.value) {
      sub?.enable({ emitEvent: false });
    } else {
      sub?.disable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  /**
   * Suggest the sub-category's GST on every pack row that is empty or still
   * holds the previous suggestion — never overwrite a rate the user picked.
   */
  private refreshGst(): void {
    const sub = this.findSubCategory();
    const rate = sub ? this.categoryService.gstOn(sub) : null;
    this.gstInfo = rate
      ? {
          rate: rate.rate,
          since: rate.effectiveFrom
            ? new Date(`${rate.effectiveFrom}T00:00:00`).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })
            : '',
        }
      : null;
    this.cdr.markForCheck();
  }

  /** A category with no sub-categories yet — the user must add one first. */
  get noSubCategories(): boolean {
    return !!this.form.get('category')?.value && this.subCategoryOptions.length === 0;
  }

  addSubCategory(): void {
    const category = this.findCategory();
    if (category) {
      void this.router.navigate(['/category/edit', category.id], { queryParams: { addSub: 1 } });
    }
  }

  // ── Errors ───────────────────────────────────────────────
  hasError(field: string, error = 'required'): boolean {
    return this.submitted && !!this.form.get(field)?.hasError(error);
  }

  packError(index: number, field: string, error = 'required'): boolean {
    return this.submitted && !!this.packs.at(index)?.get(field)?.hasError(error);
  }

  /** BRD 7.2 — same name, composition, form(s) and manufacturer as another medicine. */
  private findDuplicate(value: MedicineFormValue): Medicine | undefined {
    return this.service
      .getAll()
      .find(
        (m) =>
          m.id !== this.existing?.id &&
          norm(m.brandName) === norm(value.brandName) &&
          norm(m.genericName) === norm(joinComposition(value.compositions)) &&
          typesOf(m) === typesOfRows(value.packs) &&
          norm(m.manufacturer) === norm(value.manufacturer),
      );
  }

  // ── Save ─────────────────────────────────────────────────
  onSubmit(): void {
    this.submitted = true;
    const value = this.form.getRawValue() as MedicineFormValue;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.cdr.markForCheck();
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.label.medicine'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const duplicate = this.findDuplicate(value);
    if (!duplicate) {
      this.save(value);
      return;
    }
    // a warning, not a block — the user decides
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog warning',
        data: {
          header: this.translate.instant('app.label.possible.duplicate'),
          headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
          message: this.translate.instant('app.error.medicine.possible.duplicate', {
            code: this.service.codeOf(duplicate),
            name: duplicate.brandName,
          }),
          submitButton: this.translate.instant('app.label.save.anyway'),
          submitIcon: 'pi pi-save',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.save(value),
    );
  }

  private save(value: MedicineFormValue): void {
    // GST follows the sub-category's current rate; HSN keeps a saved value or the
    // medicines default (3004). Barcodes are captured at stock-in.
    const gst = (this.gstInfo?.rate ?? this.existing?.gstSlab ?? 0) as GstSlab;
    const packs: MedicinePack[] = value.packs.map((row) => ({
      medicineType: row.medicineType,
      packUnitId: row.packUnitId as number,
      sku: row.sku,
      barcode: row.barcode?.trim() || undefined,
      hsnCode: row.hsnCode?.trim() || this.existing?.hsnCode || '3004',
      gstSlab: gst,
    }));
    const first = packs[0];
    const firstUnit = this.packOf(first.packUnitId);
    const rx = value.prescriptionRequired;
    const previousSchedule = this.existing?.scheduleType;
    const fields = {
      category: value.category,
      subCategory: value.subCategory,
      brandName: value.brandName.trim(),
      genericName: joinComposition(value.compositions),
      // medicine-level type mirrors the first pack (read by billing and the list)
      unitOfMeasure: value.packs[0].medicineType,
      manufacturer: value.manufacturer.trim(),
      prescriptionRequired: rx,
      // keep a scheduled drug's schedule; otherwise follow the Rx flag
      scheduleType:
        rx === MedicinePrescriptionRequired.NO
          ? MedicineScheduleType.OTC
          : previousSchedule && previousSchedule !== MedicineScheduleType.OTC
            ? previousSchedule
            : MedicineScheduleType.H,
      // no Status field — new medicines start Active, edits keep their status
      status: this.existing?.status ?? ('Active' as MedicineStatus),
      packs,
      // medicine-level values read by billing — mirror the first pack
      hsnCode: first.hsnCode,
      gstSlab: first.gstSlab,
      barcode: first.barcode ?? '',
      packType: this.toPackType(firstUnit?.packType),
      baseUnitConversionFactor: firstUnit ? sellableUnitsPerPack(firstUnit) : 1,
    };

    if (this.existing) {
      this.service.update(this.existing.id, fields);
    } else {
      const payload: CreateMedicineRequest = {
        ...fields,
        // captured at stock-in — safe defaults until then
        reorderLevel: 0,
        rackLocation: '',
        mrp: 0,
        inUse: false,
      };
      this.service.create(payload);
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.medicine'),
      detail: this.translate.instant(
        this.isEdit ? 'app.label.medicine.updated' : 'app.label.medicine.saved',
      ),
    });
    setTimeout(() => this.router.navigate(['/medicine']), 400);
  }

  private toPackType(packType: string | undefined): PackType {
    if (packType === MedicinePackType.STRIP) return MedicinePackType.STRIP;
    if (packType === MedicinePackType.BOX) return MedicinePackType.BOX;
    return MedicinePackType.LOOSE;
  }

  cancel(): void {
    void this.router.navigate(['/medicine']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
