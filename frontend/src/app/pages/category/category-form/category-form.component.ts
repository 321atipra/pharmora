import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnInit,
} from '@angular/core';
import { Location } from '@angular/common';
import {
  FormArray,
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
import { TooltipModule } from 'primeng/tooltip';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { CategoryService, toIsoDate } from '@/core/service/category.service';
import { MedicineService } from '@/core/service/medicine.service';
import { GstSlab } from '@/core/interface/medicine.interface';
import {
  Category,
  CategoryStatus,
  GstRate,
} from '@/core/interface/category.interface';
import { SelectOption } from '@/core/interface/select-option.interface';

const ACTIVE: CategoryStatus = 'Active';

/** One sub-category row in the form (id is null until it is saved). */
interface SubCategoryValue {
  id: number | null;
  name: string;
  defaultGstSlab: number | null;
  /** Date the (new) GST rate starts. */
  gstFrom: Date | null;
}

/** Parse yyyy-MM-dd as a local date ('' → null). */
function fromIsoDate(iso: string): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Add / Edit a Category together with all of its Sub-Categories.
 * A Category is always top-level; its Sub-Categories are the rows below it,
 * so there is no Parent field.
 */
@Component({
  selector: 'app-category-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    TooltipModule,
    BreadcrumbsComponent,
    WrapSelectComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './category-form.component.html',
  styleUrl: './category-form.component.scss',
})
export class CategoryFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CategoryService);
  private readonly medicineService = inject(MedicineService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly cdr = inject(ChangeDetectorRef);

  editId: number | null = null;
  /** Errors show only after the first Save attempt. */
  submitted = false;
  /** Saved sub-categories removed in this edit — deleted on Save. */
  private removedIds: number[] = [];

  readonly gstOptions: SelectOption<string | number | null>[] = [
    { label: '0%', value: 0 },
    { label: '5%', value: 5 },
    { label: '12%', value: 12 },
    { label: '18%', value: 18 },
    { label: '28%', value: 28 },
  ];

  readonly form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    code: ['', [Validators.pattern(/^[A-Za-z0-9-]{2,10}$/)]],
    description: ['', [Validators.maxLength(250)]],
    subCategories: this.fb.array<FormGroup>([]),
  });

  get subCategories(): FormArray<FormGroup> {
    return this.form.get('subCategories') as FormArray<FormGroup>;
  }

  get isEdit(): boolean {
    return this.editId !== null;
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      let existing = this.service.getById(Number(idParam));
      // editing a sub-category opens its category, where it is one of the rows
      if (existing?.parentId != null) {
        existing = this.service.getById(existing.parentId);
      }
      if (existing) {
        this.editId = existing.id;
        this.form.patchValue({
          name: existing.name,
          code: existing.code ?? '',
          description: existing.description ?? '',
        });
        for (const child of this.service.getChildren(existing.id)) {
          this.subCategories.push(this.buildRow(child));
        }
      }
    }
    // "+" on a category row (or a brand-new category) starts with one empty row
    if (
      this.route.snapshot.queryParamMap.get('addSub') ||
      this.subCategories.length === 0
    ) {
      this.addSubCategory();
    }
  }

  private buildRow(value?: Category): FormGroup {
    // the rate in force today, and the date it started
    const current = value ? this.service.gstOn(value) : null;
    return this.fb.group({
      id: [value?.id ?? null],
      name: [value?.name ?? '', [Validators.required, Validators.maxLength(80)]],
      // required: medicines take their GST from the sub-category
      defaultGstSlab: [current?.rate ?? value?.defaultGstSlab ?? null, Validators.required],
      gstFrom: [fromIsoDate(current?.effectiveFrom ?? '') ?? new Date(), Validators.required],
      medicineCount: [value?.medicineCount ?? 0],
    });
  }

  /** Saved GST rates of a row (oldest first) — shown as history under the row. */
  gstHistoryFor(index: number): GstRate[] {
    const id = this.subCategories.at(index)?.get('id')?.value as number | null;
    const saved = id !== null ? this.service.getById(id) : undefined;
    return saved ? this.service.gstHistory(saved) : [];
  }

  /** Display date for a history entry ('' = from the start). */
  formatDate(iso: string): string {
    const date = fromIsoDate(iso);
    return date
      ? date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
      : '—';
  }

  addSubCategory(): void {
    this.subCategories.push(this.buildRow());
  }

  removeSubCategory(index: number): void {
    const row = this.subCategories.at(index);
    const { id, medicineCount } = row.getRawValue() as {
      id: number | null;
      medicineCount: number;
    };
    // BR-CAT-03 — a sub-category with medicines can only be deactivated
    if (id !== null && medicineCount > 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.label.sub.category'),
        detail: this.translate.instant('app.error.sub.category.has.medicines'),
      });
      return;
    }
    if (id !== null) {
      this.removedIds.push(id);
    }
    this.subCategories.removeAt(index);
  }

  hasError(field: string, error = 'required'): boolean {
    const control = this.form.get(field);
    return this.submitted && !!control?.hasError(error);
  }

  rowError(index: number, field: string, error = 'required'): boolean {
    const control = this.subCategories.at(index)?.get(field);
    return this.submitted && !!control?.hasError(error);
  }

  onSubmit(): void {
    this.submitted = true;
    this.markDuplicates();
    this.markGstDates();
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.notifyError('app.error.invalid.form');
      return;
    }

    const value = this.form.getRawValue() as {
      name: string;
      code: string;
      description: string;
      subCategories: SubCategoryValue[];
    };
    // Status is not edited here: new records start Active, existing keep theirs.
    const header = {
      name: value.name.trim(),
      code: value.code.trim().toUpperCase() || undefined,
      parentId: null,
      // GST lives on the sub-category only
      defaultGstSlab: null,
      description: value.description.trim() || undefined,
    };

    let categoryId = this.editId;
    if (categoryId !== null) {
      const before = this.service.getById(categoryId);
      this.service.update(categoryId, header);
      // medicines store the category by name — carry a rename through
      if (before && before.name !== header.name) {
        this.medicineService.cascadeCategory(before.name, null, {
          category: header.name,
        });
      }
    } else {
      categoryId = this.service.create({ ...header, status: ACTIVE }).id;
    }

    for (const id of this.removedIds) {
      this.service.delete(id);
    }
    for (const sub of value.subCategories) {
      const before = sub.id !== null ? this.service.getById(sub.id) : undefined;
      const gstHistory = this.nextGstHistory(before, sub);
      // the rate in force today, for lists and for medicines right now
      const today = this.service.gstOn({ ...(before ?? ({} as Category)), gstHistory });
      const payload = {
        name: sub.name.trim(),
        parentId: categoryId,
        gstHistory,
        defaultGstSlab: today?.rate ?? null,
      };
      if (before && sub.id !== null) {
        this.service.update(sub.id, payload);
        // new current GST → medicines still on the old rate follow it
        // (a medicine with its own rate keeps it)
        if (
          payload.defaultGstSlab !== null &&
          before.defaultGstSlab !== payload.defaultGstSlab
        ) {
          this.medicineService.cascadeGst(
            header.name,
            before.name,
            before.defaultGstSlab as GstSlab | null,
            payload.defaultGstSlab as GstSlab,
          );
        }
        // rename → every medicine of the sub-category
        if (before.name !== payload.name) {
          this.medicineService.cascadeCategory(header.name, before.name, {
            subCategory: payload.name,
          });
        }
      } else {
        this.service.create({ ...payload, status: ACTIVE });
      }
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.category'),
      detail: this.translate.instant(
        this.isEdit ? 'app.label.category.updated' : 'app.label.category.saved',
      ),
    });
    setTimeout(() => this.router.navigate(['/category']), 400);
  }

  /**
   * A new rate is added (never overwritten): the old one stays in force until
   * the new one's Effective From date. Same rate = no change.
   */
  private nextGstHistory(
    before: Category | undefined,
    sub: SubCategoryValue,
  ): GstRate[] {
    const history = before ? this.service.gstHistory(before) : [];
    const rate = sub.defaultGstSlab;
    const from = toIsoDate(sub.gstFrom ?? new Date());
    if (rate === null) return history;
    const latest = history.at(-1);
    if (latest?.rate === rate) return history;
    // a rate added for the same start date replaces that entry
    return [...history.filter((r) => r.effectiveFrom !== from), { rate, effectiveFrom: from }]
      .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  }

  /** A changed rate must start after the latest saved rate. */
  private markGstDates(): void {
    for (const row of this.subCategories.controls) {
      const { id, defaultGstSlab, gstFrom } = row.getRawValue() as {
        id: number | null;
        defaultGstSlab: number | null;
        gstFrom: Date | null;
      };
      const saved = id !== null ? this.service.getById(id) : undefined;
      const latest = saved ? this.service.gstHistory(saved).at(-1) : undefined;
      if (!latest || latest.rate === defaultGstSlab || !gstFrom) continue;
      if (latest.effectiveFrom && toIsoDate(gstFrom) < latest.effectiveFrom) {
        const control = row.get('gstFrom');
        control?.setErrors({ ...(control.errors ?? {}), before: true });
      }
    }
  }

  /** BR-CAT-04 — names unique within their level (categories; siblings). */
  private markDuplicates(): void {
    const name = this.form.get('name');
    const categoryName = String(name?.value ?? '').trim();
    if (
      categoryName &&
      this.service.isNameTaken(categoryName, null, this.editId ?? undefined)
    ) {
      name?.setErrors({ ...(name.errors ?? {}), duplicate: true });
    }

    const code = this.form.get('code');
    const codeValue = String(code?.value ?? '').trim().toUpperCase();
    if (
      codeValue &&
      this.service
        .getCategories()
        .some((c) => c.id !== this.editId && c.code?.toUpperCase() === codeValue)
    ) {
      code?.setErrors({ ...(code.errors ?? {}), duplicate: true });
    }

    const seen = new Set<string>();
    for (const row of this.subCategories.controls) {
      const control = row.get('name');
      const key = String(control?.value ?? '').trim().toLowerCase();
      if (!key) continue;
      if (seen.has(key)) {
        control?.setErrors({ ...(control.errors ?? {}), duplicate: true });
      }
      seen.add(key);
    }
    this.cdr.markForCheck();
  }

  private notifyError(key: string): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.label.category'),
      detail: this.translate.instant(key),
    });
  }

  cancel(): void {
    void this.router.navigate(['/category']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
