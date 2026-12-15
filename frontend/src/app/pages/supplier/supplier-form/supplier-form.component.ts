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
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { SupplierService } from '@/core/service/supplier.service';
import { apiError } from '@/core/service/api.service';
import { CreateSupplierRequest } from '@/core/interface/supplier.interface';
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
    BreadcrumbsComponent,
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

  readonly form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    gstin: ['', Validators.pattern(GSTIN_PATTERN)],
    drugLicenseNo: ['', [Validators.required, Validators.maxLength(30)]],
    contactPerson: [''],
    phone: ['', Validators.pattern(/^[6-9]\d{9}$/)],
    email: ['', Validators.email],
    address: [''],
    // not shown on the form — new suppliers default to Net 30; edits keep the saved term
    paymentTerm: [SupplierPaymentTerm.NET_30],
    // not shown on the form — new suppliers are Active; edits keep the saved status
    status: [StatusConstant.ACTIVE],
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

    const request =
      this.isEdit && this.editId !== null
        ? this.service.update(this.editId, payload)
        : this.service.create(payload);
    request
      .then(() => {
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.supplier'),
          detail: this.translate.instant(
            this.isEdit
              ? 'app.label.supplier.updated'
              : 'app.label.supplier.saved',
          ),
        });
        setTimeout(() => this.router.navigate(['/supplier']), 400);
      })
      .catch((err: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: this.translate.instant('app.label.supplier'),
          detail: apiError(err),
        }),
      );
  }

  cancel(): void {
    void this.router.navigate(['/supplier']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
