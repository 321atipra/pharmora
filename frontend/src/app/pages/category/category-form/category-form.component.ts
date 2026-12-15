import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnInit,
  signal,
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
import { LookupService } from '@/core/service/lookup.service';
import { DataSyncService } from '@/core/service/data-sync.service';
import { apiError } from '@/core/service/api.service';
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
  private readonly sync = inject(DataSyncService);
  private readonly lookupService = inject(LookupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly cdr = inject(ChangeDetectorRef);

  editId: number | null = null;
  /** Errors show only after the first Save attempt. */
  submitted = false;
  readonly saving = signal(false);
  /** Saved sub-categories removed in this edit — deleted on Save. */
  private removedIds: number[] = [];

  /** GST slabs from the lookup master (+ the rates this category's rows already use). */
  gstOptions: SelectOption<string | number | null>[] = this.lookupService.gstOptions();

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
        this.gstOptions = this.lookupService.gstOptions(
          ...this.subCategories.controls.map((row) => row.get('defaultGstSlab')?.value as number | null),
        );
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
    if (this.saving()) return;

    const wasEdit = this.isEdit;
    this.saving.set(true);
    this.save()
      .then(() => {
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.category'),
          detail: this.translate.instant(
            wasEdit ? 'app.label.category.updated' : 'app.label.category.saved',
          ),
        });
        setTimeout(() => this.router.navigate(['/category']), 400);
      })
      .catch((err: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: this.translate.instant('app.label.category'),
          detail: apiError(err),
        }),
      )
      .finally(() => {
        this.saving.set(false);
        this.cdr.markForCheck();
      });
  }

  /**
   * Saves the category, then its sub-categories one by one. What the server
   * accepted is recorded on the form (ids, removed rows), so after a failure
   * Save again carries on instead of creating duplicates.
   */
  private async save(): Promise<void> {
    const value = this.form.getRawValue() as {
      name: string;
      code: string;
      description: string;
      subCategories: SubCategoryValue[];
    };
    const header = {
      name: value.name.trim(),
      code: value.code.trim().toUpperCase() || undefined,
      description: value.description.trim() || undefined,
    };
    // medicines show category names and take GST from the sub-category
    let medicinesChanged = false;

    try {
      // Status is not edited here: new records start Active, existing keep theirs.
      let categoryId = this.editId;
      if (categoryId !== null) {
        const before = this.service.getById(categoryId);
        await this.service.update(categoryId, {
          ...header,
          status: before?.status ?? ACTIVE,
        });
        medicinesChanged ||= !!before && before.name !== header.name;
      } else {
        categoryId = (await this.service.create({ ...header, status: ACTIVE })).id;
        this.editId = categoryId;
      }

      while (this.removedIds.length) {
        await this.service.delete(this.removedIds[0]);
        this.removedIds.shift();
      }

      for (const row of this.subCategories.controls) {
        const sub = row.getRawValue() as SubCategoryValue;
        const name = sub.name.trim();
        const from = toIsoDate(sub.gstFrom ?? new Date());
        const before = sub.id !== null ? this.service.getById(sub.id) : undefined;

        if (!before || sub.id === null) {
          const created = await this.service.create({
            name,
            status: ACTIVE,
            parentId: categoryId,
            gstRate: sub.defaultGstSlab ?? undefined,
            gstEffectiveFrom: from,
          });
          row.patchValue({ id: created.id });
          continue;
        }

        if (before.name !== name) {
          await this.service.update(sub.id, {
            name,
            code: before.code,
            description: before.description,
            status: before.status,
          });
          medicinesChanged = true;
        }
        // a new rate is added (never overwritten): the old one stays in force
        // until the new one's Effective From date. Same rate = no change.
        const latest = this.service.gstHistory(before).at(-1);
        if (sub.defaultGstSlab !== null && latest?.rate !== sub.defaultGstSlab) {
          await this.service.addGstRate(sub.id, {
            rate: sub.defaultGstSlab,
            effectiveFrom: from,
          });
          medicinesChanged = true;
        }
      }
    } finally {
      if (medicinesChanged) {
        await this.sync.refresh('medicine').catch(() => undefined);
      }
    }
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
