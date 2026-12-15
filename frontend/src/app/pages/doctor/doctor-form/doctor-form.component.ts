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
import { TextareaModule } from 'primeng/textarea';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { DoctorService } from '@/core/service/doctor.service';
import { apiError } from '@/core/service/api.service';
import { CreateDoctorRequest } from '@/core/interface/doctor.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';

@Component({
  selector: 'app-doctor-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    BreadcrumbsComponent,
  ],
  templateUrl: './doctor-form.component.html',
  styleUrl: './doctor-form.component.scss',
})
export class DoctorFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(DoctorService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;

  readonly form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    registrationNo: ['', [Validators.required, Validators.maxLength(30)]],
    specialization: ['', Validators.maxLength(60)],
    qualification: ['', Validators.maxLength(60)],
    clinic: ['', Validators.maxLength(100)],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', Validators.email],
    address: [''],
    // not shown on the form; new doctors start Active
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

  hasError(field: string, error = 'required'): boolean {
    const control = this.form.get(field);
    return (
      !!control && control.hasError(error) && (control.dirty || control.touched)
    );
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toastError('app.error.invalid.form');
      return;
    }

    const raw = this.form.getRawValue() as CreateDoctorRequest;
    const payload: CreateDoctorRequest = {
      ...raw,
      name: raw.name.trim(),
      registrationNo: raw.registrationNo.trim(),
    };

    if (
      this.service.isRegistrationTaken(
        payload.registrationNo,
        this.editId ?? undefined,
      )
    ) {
      this.form.get('registrationNo')?.setErrors({ duplicate: true });
      this.toastError('app.error.registration.no.duplicate');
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
          summary: this.translate.instant('app.title.doctor'),
          detail: this.translate.instant(
            this.isEdit ? 'app.label.doctor.updated' : 'app.label.doctor.saved',
          ),
        });
        setTimeout(() => this.router.navigate(['/doctor']), 400);
      })
      .catch((err: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: this.translate.instant('app.title.doctor'),
          detail: apiError(err),
        }),
      );
  }

  private toastError(key: string): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.title.doctor'),
      detail: this.translate.instant(key),
    });
  }

  cancel(): void {
    void this.router.navigate(['/doctor']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
