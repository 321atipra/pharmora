import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { Location } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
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
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { DiscountService } from '@/core/service/discount.service';
import {
  CreateDiscountRequest,
  DiscountType,
} from '@/core/interface/discount.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import {
  DiscountStatusEnum,
  DiscountTypeEnum,
} from '@/core/constrains/discount.constant';

@Component({
  selector: 'app-discount-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    BreadcrumbsComponent,
    WrapSelectComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './discount-form.component.html',
  styleUrl: './discount-form.component.scss',
})
export class DiscountFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(DiscountService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly destroy$ = new Subject<void>();

  editId: number | null = null;

  readonly typeOptions: SelectOption<string | number | boolean>[] = [
    { label: 'Percentage', value: DiscountTypeEnum.PERCENTAGE },
    { label: 'Flat ₹', value: DiscountTypeEnum.FLAT },
    { label: 'Buy X Get Y', value: DiscountTypeEnum.BUY_X_GET_Y },
  ];
  readonly scopeOptions: SelectOption<string | number | boolean>[] = [
    { label: 'Item', value: 'Item' },
    { label: 'Category', value: 'Category' },
    { label: 'Customer', value: 'Customer' },
    { label: 'Bill', value: 'Bill' },
  ];
  readonly statusOptions: SelectOption<string | number | boolean>[] = [
    { label: 'Active', value: DiscountStatusEnum.ACTIVE },
    { label: 'Inactive', value: DiscountStatusEnum.INACTIVE },
    { label: 'Scheduled', value: DiscountStatusEnum.SCHEDULED },
    { label: 'Expired', value: DiscountStatusEnum.EXPIRED },
  ];
  readonly yesNoOptions: SelectOption<string | number | boolean>[] = [
    { label: 'Yes', value: true },
    { label: 'No', value: false },
  ];

  readonly form: FormGroup = this.fb.group(
    {
      ruleName: ['', Validators.required],
      discountType: [null, Validators.required],
      scope: [null, Validators.required],
      targetRef: ['', Validators.required],
      discountValue: [null, [Validators.required, Validators.min(0)]],
      maxDiscountPct: [
        0,
        [Validators.required, Validators.min(0), Validators.max(100)],
      ],
      capAmount: [0, [Validators.required, Validators.min(0)]],
      minBillAmount: [0, [Validators.required, Validators.min(0)]],
      validFrom: [null, Validators.required],
      validTo: [null, Validators.required],
      cashierCapPct: [
        5,
        [Validators.required, Validators.min(0), Validators.max(100)],
      ],
      storeManagerCapPct: [
        15,
        [Validators.required, Validators.min(0), Validators.max(100)],
      ],
      requiresApproval: [false, Validators.required],
      combinable: [false, Validators.required],
      dpcoControlled: [false, Validators.required],
      priority: [1, [Validators.required, Validators.min(1)]],
      status: [DiscountStatusEnum.ACTIVE, Validators.required],
    },
    { validators: [this.dateRangeValidator] },
  );

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.form.patchValue({
          ...existing,
          validFrom: existing.validFrom ? new Date(existing.validFrom) : null,
          validTo: existing.validTo ? new Date(existing.validTo) : null,
        });
      }
    }

    this.applyTypeRules(this.form.get('discountType')?.value);
    this.form
      .get('discountType')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((value: DiscountType) => this.applyTypeRules(value));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** BR-DISC-02 — percentage discounts are capped at 100%; flat / Buy-X-Get-Y are not. */
  private applyTypeRules(type: DiscountType | null): void {
    const control = this.form.get('discountValue');
    if (!control) return;
    const validators = [Validators.required, Validators.min(0)];
    if (type === DiscountTypeEnum.PERCENTAGE) {
      validators.push(Validators.max(100));
    }
    control.setValidators(validators);
    control.updateValueAndValidity({ emitEvent: false });
  }

  /** BR-DISC-03 — validity end date must not precede the start date. */
  private dateRangeValidator(group: AbstractControl): ValidationErrors | null {
    const from = group.get('validFrom')?.value;
    const to = group.get('validTo')?.value;
    if (from && to && new Date(to) < new Date(from)) {
      return { dateRange: true };
    }
    return null;
  }

  get isEdit(): boolean {
    return this.editId !== null;
  }

  get isPercentage(): boolean {
    return this.form.get('discountType')?.value === DiscountTypeEnum.PERCENTAGE;
  }

  hasError(field: string, error: string = 'required'): boolean {
    const control = this.form.get(field);
    return (
      !!control && control.hasError(error) && (control.dirty || control.touched)
    );
  }

  get invalidDateRange(): boolean {
    const control = this.form.get('validTo');
    return (
      this.form.hasError('dateRange') &&
      !!control &&
      (control.dirty || control.touched)
    );
  }

  private toIsoDate(value: Date | string | null): string {
    if (!value) return '';
    const d = value instanceof Date ? value : new Date(value);
    const year = d.getFullYear();
    const month = `${d.getMonth() + 1}`.padStart(2, '0');
    const day = `${d.getDate()}`.padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.discount'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const raw = this.form.getRawValue();
    const payload: CreateDiscountRequest = {
      ...raw,
      validFrom: this.toIsoDate(raw.validFrom),
      validTo: this.toIsoDate(raw.validTo),
    };

    if (this.isEdit && this.editId !== null) {
      this.service.update(this.editId, payload);
    } else {
      this.service.create({ ...payload, inUse: false });
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.discount'),
      detail: this.translate.instant(
        this.isEdit ? 'app.label.discount.updated' : 'app.label.discount.saved',
      ),
    });

    setTimeout(() => this.router.navigate(['/discount']), 400);
  }

  cancel(): void {
    this.router.navigate(['/discount']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
