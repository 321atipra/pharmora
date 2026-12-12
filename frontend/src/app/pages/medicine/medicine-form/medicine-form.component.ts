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
import { ActionConstant } from '@/core/constrains/action-constant';
import { MedicineService } from '@/core/service/medicine.service';
import { CategoryService } from '@/core/service/category.service';
import { PackUnitService } from '@/core/service/pack-unit.service';
import { packUnitLabel } from '@/core/interface/pack-unit.interface';
import {
  CreateMedicineRequest,
  GstSlab,
  Medicine,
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

/** One form of the medicine (Tablet, Syrup…). */
interface FormRowValue {
  id: number | null;
  medicineType: string;
  packUnitIds: number[];
  gstSlab: GstSlab;
}

interface MedicineFormValue {
  category: string;
  subCategory: string;
  name: string;
  forms: FormRowValue[];
}

/** Base units allowed for a medicine type (null = any). */
function unitsFor(type: string | null): readonly string[] | null {
  return (type && MEDICINE_TYPE_UNITS[type]) || null;
}

/**
 * Per form row: pack sizes must fit the type (a Tablet is never ml) and all
 * count the same unit. The error is shown on the row's Pack Sizes field.
 */
function packsFitType(packs: PackUnitService): ValidatorFn {
  return (row: AbstractControl): ValidationErrors | null => {
    const control = row.get('packUnitIds');
    const ids = (control?.value as number[] | null) ?? [];
    const units = ids.map((id) => packs.getById(id)?.baseUnit ?? '');
    const allowed = unitsFor(row.get('medicineType')?.value as string | null);
    let error: string | null = null;
    if (allowed && units.some((u) => !allowed.includes(u))) {
      error = 'wrongType';
    } else if (new Set(units).size > 1) {
      error = 'mixedUnits';
    }
    const rest = { ...(control?.errors ?? {}) };
    delete rest['wrongType'];
    delete rest['mixedUnits'];
    const next = error ? { ...rest, [error]: true } : rest;
    control?.setErrors(Object.keys(next).length ? next : null);
    return null;
  };
}

/**
 * Add / Edit Medicine.
 *  Medicine — Category › Sub-Category › Name
 *   └─ Forms — Type · Pack Sizes · GST (one row per form)
 * Each form row is saved as its own sellable item (Medicine record), so billing
 * and stock work per form. Batch, expiry, MRP, purchase rate and barcodes are
 * captured at stock-in.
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
  private readonly categoryService = inject(CategoryService);
  private readonly packUnitService = inject(PackUnitService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  /** Ids of the saved forms being edited (empty when adding). */
  private loadedIds: number[] = [];
  /** Saved forms removed in this edit — deleted on Save. */
  private removedIds: number[] = [];
  /** Errors show only after the first Save attempt. */
  submitted = false;

  categoryOptions: SelectOption<string | number>[] = this.categoryService
    .getCategories()
    .filter((c) => c.status === StatusConstant.ACTIVE)
    .map((c) => ({ label: c.name, value: c.name }));
  subCategoryOptions: SelectOption<string | number>[] = [];
  readonly typeOptions: SelectOption<string | number>[] = MEDICINE_TYPES.map((t) => ({
    label: t,
    value: t,
  }));
  readonly gstOptions: SelectOption<string | number>[] = [0, 5, 12, 18, 28].map((r) => ({
    label: `${r}%`,
    value: r,
  }));

  /** Current GST of the chosen sub-category — suggested for each form row. */
  gstInfo: { rate: number; since: string } | null = null;

  readonly form: FormGroup = this.fb.group({
    category: [null as string | null, Validators.required],
    subCategory: [{ value: null as string | null, disabled: true }, Validators.required],
    name: ['', [Validators.required, Validators.maxLength(120)]],
    forms: this.fb.array<FormGroup>([]),
  });

  get forms(): FormArray<FormGroup> {
    return this.form.get('forms') as FormArray<FormGroup>;
  }

  get isEdit(): boolean {
    return this.loadedIds.length > 0;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const existing = idParam ? this.service.getById(Number(idParam)) : undefined;
    if (existing) {
      // all saved forms of this medicine (same name in the same sub-category)
      const siblings = this.service
        .getAll()
        .filter(
          (m) =>
            m.category === existing.category &&
            m.subCategory === existing.subCategory &&
            m.brandName === existing.brandName,
        );
      this.loadedIds = siblings.map((m) => m.id);
      this.form.patchValue({
        category: existing.category,
        subCategory: existing.subCategory || null,
        name: existing.brandName,
      });
      if (!this.categoryOptions.some((o) => o.value === existing.category)) {
        this.categoryOptions = [
          ...this.categoryOptions,
          { label: existing.category, value: existing.category },
        ];
      }
      for (const m of siblings) {
        this.forms.push(this.buildRow(m));
      }
    }
    if (this.forms.length === 0) {
      this.forms.push(this.buildRow());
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

  // ── Form rows ────────────────────────────────────────────
  private buildRow(m?: Medicine): FormGroup {
    const row = this.fb.group(
      {
        id: [m?.id ?? null],
        medicineType: [m?.unitOfMeasure || null, Validators.required],
        packUnitIds: [m?.packUnitIds ?? [], Validators.required],
        gstSlab: [m?.gstSlab ?? this.gstInfo?.rate ?? null, Validators.required],
        inUse: [m?.inUse ?? false],
      },
      { validators: packsFitType(this.packUnitService) },
    );
    // changing the type drops packs that no longer fit
    row
      .get('medicineType')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((type: string | null) => {
        const allowed = unitsFor(type);
        const packs = row.get('packUnitIds');
        const kept = ((packs?.value as number[] | null) ?? []).filter((id) => {
          const unit = this.packUnitService.getById(id)?.baseUnit ?? '';
          return !allowed || allowed.includes(unit);
        });
        packs?.setValue(kept);
        this.cdr.markForCheck();
      });
    return row;
  }

  addForm(): void {
    this.forms.push(this.buildRow());
  }

  removeForm(index: number): void {
    const { id, inUse } = this.forms.at(index).getRawValue() as {
      id: number | null;
      inUse: boolean;
    };
    // BR-MED-02 — a form with stock / transactions cannot be removed
    if (id !== null && inUse) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.label.medicine'),
        detail: this.translate.instant('app.error.form.in.use'),
      });
      return;
    }
    if (id !== null) {
      this.removedIds.push(id);
    }
    this.forms.removeAt(index);
  }

  /** Pack sizes that fit a row's medicine type. */
  packOptionsFor(index: number): SelectOption<string | number>[] {
    const type = this.forms.at(index)?.get('medicineType')?.value as string | null;
    if (!type) return [];
    const allowed = unitsFor(type);
    return this.packUnitService
      .getAll()
      .filter((u) => !allowed || allowed.includes(u.baseUnit))
      .map((u) => ({ label: packUnitLabel(u), value: u.id }));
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
      sub?.setValue(null);
    }
    if (this.form.get('category')?.value) {
      sub?.enable({ emitEvent: false });
    } else {
      sub?.disable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  /**
   * Suggest the sub-category's GST on every form row that is empty or still
   * holds the previous suggestion — never overwrite a rate the user picked.
   */
  private refreshGst(): void {
    const sub = this.findSubCategory();
    const rate = sub ? this.categoryService.gstOn(sub) : null;
    if (rate) {
      for (const row of this.forms.controls) {
        const gst = row.get('gstSlab');
        if (gst?.value == null || gst.value === this.gstInfo?.rate) {
          gst?.setValue(rate.rate);
        }
      }
    }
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
      this.router.navigate(['/category/edit', category.id], {
        queryParams: { addSub: 1 },
      });
    }
  }

  // ── Errors ───────────────────────────────────────────────
  hasError(field: string, error = 'required'): boolean {
    return this.submitted && !!this.form.get(field)?.hasError(error);
  }

  rowError(index: number, field: string, error = 'required'): boolean {
    return this.submitted && !!this.forms.at(index)?.get(field)?.hasError(error);
  }

  /** Same name in the sub-category (another medicine) or the same type twice. */
  private markDuplicates(value: MedicineFormValue): void {
    const name = value.name.trim().toLowerCase();
    const nameControl = this.form.get('name');
    if (
      name &&
      this.service
        .getAll()
        .some(
          (m) =>
            !this.loadedIds.includes(m.id) &&
            m.category === value.category &&
            m.subCategory === value.subCategory &&
            m.brandName.trim().toLowerCase() === name,
        )
    ) {
      nameControl?.setErrors({ ...(nameControl.errors ?? {}), duplicate: true });
    }

    const seen = new Set<string>();
    value.forms.forEach((row, i) => {
      if (!row.medicineType) return;
      const key = row.medicineType.toLowerCase();
      if (seen.has(key)) {
        const control = this.forms.at(i).get('medicineType');
        control?.setErrors({ ...(control.errors ?? {}), duplicate: true });
      }
      seen.add(key);
    });
  }

  // ── Save ─────────────────────────────────────────────────
  onSubmit(): void {
    this.submitted = true;
    const value = this.form.getRawValue() as MedicineFormValue;
    this.markDuplicates(value);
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

    const name = value.name.trim();
    for (const id of this.removedIds) {
      this.service.delete(id);
    }
    for (const row of value.forms) {
      const fields = {
        category: value.category,
        subCategory: value.subCategory,
        brandName: name,
        // shown beside the name in billing search, e.g. "Calpol (Tablet)"
        genericName: row.medicineType,
        unitOfMeasure: row.medicineType,
        packUnitIds: row.packUnitIds,
        // units in the smallest pack — the pack actually received is picked at stock-in
        baseUnitConversionFactor: Math.min(
          ...row.packUnitIds.map((id) => this.packUnitService.getById(id)?.quantity ?? 1),
        ),
        gstSlab: row.gstSlab,
      };
      if (row.id !== null) {
        this.service.update(row.id, fields);
      } else {
        const payload: CreateMedicineRequest = {
          ...fields,
          // captured later / at stock-in — safe defaults until then
          manufacturer: '',
          scheduleType: MedicineScheduleType.OTC,
          prescriptionRequired: MedicinePrescriptionRequired.NO,
          hsnCode: '3004',
          packType: MedicinePackType.STRIP,
          reorderLevel: 0,
          rackLocation: '',
          barcode: '',
          mrp: 0,
          status: StatusConstant.ACTIVE,
          inUse: false,
        };
        this.service.create(payload);
      }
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

  cancel(): void {
    this.router.navigate(['/medicine']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
