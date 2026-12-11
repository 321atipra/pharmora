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
import { InputTextModule } from 'primeng/inputtext';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { MedicineService } from '@/core/service/medicine.service';
import { CategoryService } from '@/core/service/category.service';
import {
  CreateMedicineRequest,
  GstSlab,
} from '@/core/interface/medicine.interface';
import { Category } from '@/core/interface/category.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import {
  MedicinePackType,
  MedicinePrescriptionRequired,
  MedicineScheduleType,
  MEDICINE_TYPES,
} from '@/core/constrains/medicine.constant';

/** The three fields this form edits. */
interface MedicineFormValue {
  category: string;
  subCategory: string;
  name: string;
  medicineType: string;
}

/**
 * Add / Edit Medicine — Category → Sub-Category → Medicine Name → Type.
 * GST comes from the sub-category; schedule, pack, batch, expiry, MRP and
 * barcodes are captured later (at stock-in). Categories are stored by name.
 */
@Component({
  selector: 'app-medicine-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    BreadcrumbsComponent,
    WrapSelectComponent,
  ],
  templateUrl: './medicine-form.component.html',
  styleUrl: './medicine-form.component.scss',
})
export class MedicineFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(MedicineService);
  private readonly categoryService = inject(CategoryService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;
  /** Errors show only after the first Save attempt. */
  submitted = false;

  /** Active top-level categories from the Category master. */
  categoryOptions: SelectOption<string | number>[] = this.categoryService
    .getCategories()
    .filter((c) => c.status === StatusConstant.ACTIVE)
    .map((c) => ({ label: c.name, value: c.name }));
  /** Active sub-categories of the chosen category. */
  subCategoryOptions: SelectOption<string | number>[] = [];

  readonly form: FormGroup = this.fb.group({
    category: [null as string | null, Validators.required],
    subCategory: [{ value: null as string | null, disabled: true }, Validators.required],
    name: ['', [Validators.required, Validators.maxLength(120)]],
    medicineType: [null as string | null, Validators.required],
  });

  readonly typeOptions: SelectOption<string | number>[] = MEDICINE_TYPES.map(
    (t) => ({ label: t, value: t }),
  );

  /** GST in force today for the chosen sub-category (read-only on this form). */
  gstInfo: { rate: number; since: string } | null = null;

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.form.patchValue({
          category: existing.category,
          subCategory: existing.subCategory || null,
          name: existing.brandName,
          medicineType: existing.unitOfMeasure || null,
        });
        // keep an existing medicine's category visible even if it left the master
        if (!this.categoryOptions.some((o) => o.value === existing.category)) {
          this.categoryOptions = [
            ...this.categoryOptions,
            { label: existing.category, value: existing.category },
          ];
        }
      }
    }
    this.loadSubCategories(false);

    this.form
      .get('category')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadSubCategories(true));

    this.refreshGst();
    this.form
      .get('subCategory')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.refreshGst());
  }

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

  /** Fill the Sub-Category list for the chosen category (clearing it on a change). */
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

  /** Show the sub-category's current GST and the date it started. */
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

  get isEdit(): boolean {
    return this.editId !== null;
  }

  /** A category with no sub-categories yet — the user must add one first. */
  get noSubCategories(): boolean {
    return !!this.form.get('category')?.value && this.subCategoryOptions.length === 0;
  }

  hasError(field: string, error = 'required'): boolean {
    return this.submitted && !!this.form.get(field)?.hasError(error);
  }

  onSubmit(): void {
    this.submitted = true;
    const value = this.form.getRawValue() as MedicineFormValue;
    const name = (value.name ?? '').trim();

    // same medicine name twice in one sub-category is a duplicate
    const nameControl = this.form.get('name');
    if (
      name &&
      this.service
        .getAll()
        .some(
          (m) =>
            m.id !== this.editId &&
            m.category === value.category &&
            m.subCategory === value.subCategory &&
            m.brandName.trim().toLowerCase() === name.toLowerCase(),
        )
    ) {
      nameControl?.setErrors({ ...(nameControl.errors ?? {}), duplicate: true });
    }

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

    const existing = this.editId !== null ? this.service.getById(this.editId) : undefined;
    // GST lives on the sub-category — the rate in force today
    const sub = this.findSubCategory();
    const gstSlab = ((sub ? this.categoryService.gstOn(sub)?.rate : undefined) ??
      existing?.gstSlab ??
      0) as GstSlab;
    const fields = {
      category: value.category,
      subCategory: value.subCategory,
      // one name for now; it is shown and searched as both brand and generic
      brandName: name,
      genericName: name,
      unitOfMeasure: value.medicineType,
      gstSlab,
    };

    if (existing && this.editId !== null) {
      this.service.update(this.editId, fields);
    } else {
      const payload: CreateMedicineRequest = {
        ...fields,
        // captured later (stock-in) — safe defaults until then
        manufacturer: '',
        scheduleType: MedicineScheduleType.OTC,
        prescriptionRequired: MedicinePrescriptionRequired.NO,
        hsnCode: '3004',
        packType: MedicinePackType.STRIP,
        baseUnitConversionFactor: 1,
        reorderLevel: 0,
        rackLocation: '',
        barcode: '',
        mrp: 0,
        status: StatusConstant.ACTIVE,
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

  /** Jump to the category's form to add its first sub-category. */
  addSubCategory(): void {
    const category = this.findCategory();
    if (category) {
      this.router.navigate(['/category/edit', category.id], {
        queryParams: { addSub: 1 },
      });
    }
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
