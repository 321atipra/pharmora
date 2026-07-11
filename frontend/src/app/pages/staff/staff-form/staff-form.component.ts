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
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { StaffService } from '@/core/service/staff.service';
import { CreateStaffRequest } from '@/core/interface/staff.interface';
import { SelectOption } from '@/core/interface/select-option.interface';

@Component({
  selector: 'app-staff-form',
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
  templateUrl: './staff-form.component.html',
  styleUrl: './staff-form.component.scss',
})
export class StaffFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(StaffService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;

  readonly roleOptions: SelectOption[] = [
    {
      label: this.translate.instant('app.label.administrator'),
      value: 'Admin',
    },
    { label: this.translate.instant('app.label.manager'), value: 'Manager' },
    {
      label: this.translate.instant('app.label.pharmacist'),
      value: 'Pharmacist',
    },
    { label: this.translate.instant('app.label.cashier'), value: 'Cashier' },
    {
      label: this.translate.instant('app.label.store.keeper'),
      value: 'Store Keeper',
    },
  ];
  readonly statusOptions: SelectOption[] = [
    { label: this.translate.instant('app.label.active'), value: 'Active' },
    { label: this.translate.instant('app.label.inactive'), value: 'Inactive' },
  ];

  readonly form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    employeeId: ['', Validators.required],
    role: [null, Validators.required],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', Validators.email],
    joiningDate: [new Date(), Validators.required],
    salary: [0, [Validators.required, Validators.min(0)]],
    status: ['Active', Validators.required],
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      const existing = this.service.getById(this.editId);
      if (existing) {
        this.form.patchValue({
          ...existing,
          joiningDate: existing.joiningDate
            ? new Date(existing.joiningDate)
            : null,
        });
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

  private toIso(value: unknown): string {
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'string') return value.slice(0, 10);
    return '';
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.staff'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const raw = this.form.getRawValue();

    // Employee ID must be unique across staff records.
    if (
      this.service.isEmployeeIdTaken(raw.employeeId, this.editId ?? undefined)
    ) {
      this.form.get('employeeId')?.setErrors({ duplicate: true });
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.staff'),
        detail: this.translate.instant('app.error.employee.id.duplicate'),
      });
      return;
    }

    const payload: CreateStaffRequest = {
      name: raw.name,
      employeeId: raw.employeeId,
      role: raw.role,
      phone: raw.phone,
      email: raw.email,
      joiningDate: this.toIso(raw.joiningDate),
      salary: raw.salary ?? 0,
      status: raw.status,
    };

    if (this.isEdit && this.editId !== null) {
      this.service.update(this.editId, payload);
    } else {
      this.service.create(payload);
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.staff'),
      detail: this.translate.instant(
        this.isEdit ? 'app.label.staff.updated' : 'app.label.staff.saved',
      ),
    });

    setTimeout(() => this.router.navigate(['/staff']), 400);
  }

  cancel(): void {
    this.router.navigate(['/staff']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
