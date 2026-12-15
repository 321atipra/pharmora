import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe, Location } from '@angular/common';
import {
  FormBuilder,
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
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { CustomerService } from '@/core/service/customer.service';
import { LookupService } from '@/core/service/lookup.service';
import { apiError } from '@/core/service/api.service';
import {
  CreateCustomerRequest,
  CustomerPurchase,
  CustomerType,
} from '@/core/interface/customer.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { CustomerTypeEnum } from '@/core/constrains/customer.constant';

/** GST format: 2-digit state + 10-char PAN + 1 entity + Z + 1 checksum (BR-CUST-02). */
const GSTIN_PATTERN =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

/** Purchase row plus the preformatted date the config-mode sub-table renders. */
type PurchaseRow = CustomerPurchase & { dateDisplay: string };

@Component({
  selector: 'app-customer-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    WrapSelectComponent,
  ],
  templateUrl: './customer-form.component.html',
  styleUrl: './customer-form.component.scss',
})
export class CustomerFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CustomerService);
  private readonly lookupService = inject(LookupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly datePipe = new DatePipe('en-US');
  private readonly destroy$ = new Subject<void>();

  editId: number | null = null;

  readonly purchases = signal<PurchaseRow[]>([]);

  readonly PURCHASE_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'customer-purchase-history',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      invoiceNo: 'app.label.invoice',
      dateDisplay: 'app.label.date',
      items: 'app.label.items',
      amount: 'app.label.amount',
    },
    avatarKey: 'invoiceNo',
    mobileHeader: [
      { key: 'invoiceNo', position: 'left' },
      { key: 'amount', position: 'right' },
    ],
    mobileSubHeader: {
      dateDisplay: 'app.label.date',
      items: 'app.label.items',
    },
    formattedColumns: { currency: ['amount'] },
  };

  /** Customer types from the lookup master (+ this customer's own, if since deactivated). */
  typeOptions: SelectOption[] = this.lookupService.options('CUSTOMER_TYPE');
  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  readonly form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    address: [''],
    gstin: ['', Validators.pattern(GSTIN_PATTERN)],
    customerType: [null, Validators.required],
    creditLimit: [{ value: 0, disabled: true }],
    status: [StatusConstant.ACTIVE, Validators.required],
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.form.patchValue(existing);
        this.typeOptions = this.lookupService.optionsWith('CUSTOMER_TYPE', existing.customerType);
      }
      this.service
        .loadPurchases(this.editId)
        .then((rows) =>
          this.purchases.set(
            rows.map((p) => ({
              ...p,
              dateDisplay:
                this.datePipe.transform(p.date, 'dd-MMM-yyyy') ?? '',
            })),
          ),
        )
        .catch((err: unknown) => this.toastError(err));
    }

    this.applyCreditLock(this.form.get('customerType')?.value);

    this.form
      .get('customerType')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((value: CustomerType) => this.applyCreditLock(value));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** BR-CUST-03 — credit limit is enabled and required only for Credit customers. */
  private applyCreditLock(type: CustomerType | null): void {
    const control = this.form.get('creditLimit');
    if (!control) return;
    if (type === CustomerTypeEnum.CREDIT) {
      control.enable();
      control.setValidators([Validators.required, Validators.min(1)]);
    } else {
      control.setValue(0);
      control.clearValidators();
      control.disable();
    }
    control.updateValueAndValidity();
  }

  get isEdit(): boolean {
    return this.editId !== null;
  }

  get isCredit(): boolean {
    return this.form.get('customerType')?.value === CustomerTypeEnum.CREDIT;
  }

  hasError(field: string, error = 'required'): boolean {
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
        summary: this.translate.instant('app.title.customer'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const payload = this.form.getRawValue() as CreateCustomerRequest;

    // BR-CUST-01 — phone must be unique across active customers.
    if (
      payload.status === StatusConstant.ACTIVE &&
      this.service.isPhoneTaken(payload.phone, this.editId ?? undefined)
    ) {
      this.form.get('phone')?.setErrors({ duplicate: true });
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.customer'),
        detail: this.translate.instant('app.error.phone.duplicate'),
      });
      return;
    }

    const request =
      this.isEdit && this.editId !== null
        ? this.service.update(this.editId, payload)
        : this.service.create(payload);
    request
      .then(() => {
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.title.customer'),
          detail: this.translate.instant(
            this.isEdit
              ? 'app.label.customer.updated'
              : 'app.label.customer.saved',
          ),
        });
        setTimeout(() => this.router.navigate(['/customer']), 400);
      })
      .catch((err: unknown) => this.toastError(err));
  }

  private toastError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.title.customer'),
      detail: apiError(err),
    });
  }

  cancel(): void {
    void this.router.navigate(['/customer']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
