import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
} from '@angular/core';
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
import { CategoryService } from '@/core/service/category.service';
import { CreateCategoryRequest } from '@/core/interface/category.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { CategoryScheduleType } from '@/core/constrains/category.constant';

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
    BreadcrumbsComponent,
    WrapSelectComponent,
  ],
  templateUrl: './category-form.component.html',
  styleUrl: './category-form.component.scss',
})
export class CategoryFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CategoryService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;

  readonly parentOptions: SelectOption<string | number | null>[] =
    this.buildParentOptions();
  readonly gstOptions: SelectOption<string | number | null>[] = [
    { label: 'Not Set', value: null },
    { label: '0%', value: 0 },
    { label: '5%', value: 5 },
    { label: '12%', value: 12 },
    { label: '18%', value: 18 },
    { label: '28%', value: 28 },
  ];
  readonly scheduleOptions: SelectOption<string | number | null>[] = [
    { label: 'Not Set', value: CategoryScheduleType.NOT_SET },
    { label: 'OTC', value: CategoryScheduleType.OTC },
    { label: 'H', value: CategoryScheduleType.H },
    { label: 'H1', value: CategoryScheduleType.H1 },
    { label: 'X', value: CategoryScheduleType.X },
  ];
  readonly statusOptions: SelectOption<string | number | null>[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  readonly form: FormGroup = this.fb.group({
    name: ['', Validators.required],
    parentId: [null],
    defaultGstSlab: [null],
    defaultScheduleType: [CategoryScheduleType.NOT_SET, Validators.required],
    status: [StatusConstant.ACTIVE, Validators.required],
  });

  /** BR-CAT-02 — only Active top-level categories may be chosen as a parent. */
  private buildParentOptions(): SelectOption<string | number | null>[] {
    const parents = this.service
      .getCategories()
      .filter((c) => c.status === StatusConstant.ACTIVE)
      .map((c) => ({ label: c.name, value: c.id }));
    return [
      {
        label: this.translate.instant('app.label.top.level.category'),
        value: null,
      },
      ...parents,
    ];
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.form.patchValue(existing);
      }
      return;
    }

    const parentParam = this.route.snapshot.queryParamMap.get('parentId');
    if (parentParam) {
      this.form.get('parentId')?.setValue(Number(parentParam));
    }
  }

  get isEdit(): boolean {
    return this.editId !== null;
  }

  get isSubCategory(): boolean {
    return this.form.get('parentId')?.value !== null;
  }

  hasError(field: string, error: string = 'required'): boolean {
    const control = this.form.get(field);
    return (
      !!control && control.hasError(error) && (control.dirty || control.touched)
    );
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.label.category'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const payload = this.form.getRawValue() as CreateCategoryRequest;

    // BR-CAT-04 — name must be unique within its hierarchy level.
    if (
      this.service.isNameTaken(
        payload.name,
        payload.parentId,
        this.editId ?? undefined,
      )
    ) {
      this.form.get('name')?.setErrors({ duplicate: true });
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.label.category'),
        detail: this.translate.instant('app.error.category.name.duplicate'),
      });
      return;
    }

    if (this.isEdit && this.editId !== null) {
      this.service.update(this.editId, payload);
    } else {
      this.service.create(payload);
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

  cancel(): void {
    this.router.navigate(['/category']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
