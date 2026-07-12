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
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { RatingModule } from 'primeng/rating';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { SupplierService } from '@/core/service/supplier.service';
import { CreateSupplierRequest } from '@/core/interface/supplier.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { SupplierPaymentTerm } from '@/core/constrains/supplier.constant';

/** GST format: 2-digit state + 10-char PAN + 1 entity + Z + 1 checksum (BR-SUP-01). */
const GSTIN_PATTERN =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

@Component({
  selector: 'app-supplier-form',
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
    RatingModule,
    BreadcrumbsComponent,
    WrapSelectComponent,
  ],
  templateUrl: './supplier-form.component.html',
  styleUrl: './supplier-form.component.scss',
})
export class SupplierFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(SupplierService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;

  readonly paymentTermOptions: SelectOption[] = [
    { label: 'Advance', value: SupplierPaymentTerm.ADVANCE },
    { label: 'COD', value: SupplierPaymentTerm.COD },
    { label: 'Net 15', value: SupplierPaymentTerm.NET_15 },
    { label: 'Net 30', value: SupplierPaymentTerm.NET_30 },
    { label: 'Net 45', value: SupplierPaymentTerm.NET_45 },
    { label: 'Net 60', value: SupplierPaymentTerm.NET_60 },
    { label: 'Net 90', value: SupplierPaymentTerm.NET_90 },
  ];
  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  readonly form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    gstin: ['', Validators.pattern(GSTIN_PATTERN)],
    drugLicenseNo: ['', [Validators.required, Validators.maxLength(30)]],
    contactPerson: [''],
    phone: ['', Validators.pattern(/^[6-9]\d{9}$/)],
    email: ['', Validators.email],
    address: [''],
    paymentTerm: [null, Validators.required],
    outstandingBalance: [{ value: 0, disabled: true }],
    rating: [3, [Validators.required, Validators.min(1), Validators.max(5)]],
    status: [StatusConstant.ACTIVE, Validators.required],
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.form.patchValue(existing);
      }
    }
  }

  get isEdit(): boolean {
    return this.editId !== null;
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
        summary: this.translate.instant('app.label.supplier'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const payload = this.form.getRawValue() as CreateSupplierRequest;

    // BR-SUP-02 — Drug License No. must be unique.
    if (
      this.service.isDrugLicenseTaken(
        payload.drugLicenseNo,
        this.editId ?? undefined,
      )
    ) {
      this.form.get('drugLicenseNo')?.setErrors({ duplicate: true });
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.label.supplier'),
        detail: this.translate.instant('app.error.drug.license.duplicate'),
      });
      return;
    }

    // BR-SUP-07 — no duplicate GSTIN across Active suppliers.
    if (
      payload.status === StatusConstant.ACTIVE &&
      payload.gstin &&
      this.service.isGstinTaken(payload.gstin, this.editId ?? undefined)
    ) {
      this.form.get('gstin')?.setErrors({ duplicate: true });
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.label.supplier'),
        detail: this.translate.instant('app.error.gstin.duplicate'),
      });
      return;
    }

    if (this.isEdit && this.editId !== null) {
      this.service.update(this.editId, payload);
    } else {
      this.service.create({
        ...payload,
        outstandingBalance: 0,
        inUse: false,
      });
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.supplier'),
      detail: this.translate.instant(
        this.isEdit ? 'app.label.supplier.updated' : 'app.label.supplier.saved',
      ),
    });

    setTimeout(() => this.router.navigate(['/supplier']), 400);
  }

  cancel(): void {
    this.router.navigate(['/supplier']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
