import {
ChangeDetectionStrategy,
Component,
DestroyRef,
OnInit,
inject,
signal,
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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { LookupService } from '@/core/service/lookup.service';
import { StaffService } from '@/core/service/staff.service';
import { CreateStaffRequest, Staff } from '@/core/interface/staff.interface';
import { apiError } from '@/core/service/api.service';
import { SelectOption } from '@/core/interface/select-option.interface';

/** Controls for one Indian postal address. */
function buildAddressGroup(fb: FormBuilder): FormGroup {
  return fb.group({
    houseStreet: ['', [Validators.required, Validators.maxLength(150)]],
    areaLocality: ['', Validators.maxLength(100)],
    landmark: ['', Validators.maxLength(100)],
    city: ['', [Validators.required, Validators.maxLength(60)]],
    district: ['', Validators.maxLength(60)],
    state: [null, Validators.required],
    pincode: ['', [Validators.required, Validators.pattern(/^[1-9]\d{5}$/)]],
  });
}

/** Whole years between a date and today. */
function yearsSince(d: Date): number {
  const now = new Date();
  let years = now.getFullYear() - d.getFullYear();
  const beforeBirthday =
    now.getMonth() < d.getMonth() ||
    (now.getMonth() === d.getMonth() && now.getDate() < d.getDate());
  if (beforeBirthday) years--;
  return years;
}

/** Date of Birth is optional, but when given the person must be 18+. */
function adultValidator(c: AbstractControl): ValidationErrors | null {
  const v = c.value as Date | null;
  return v && yearsSince(v) < 18 ? { underage: true } : null;
}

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
    CheckboxModule,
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
  private readonly lookupService = inject(LookupService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  editId: number | null = null;


  readonly form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', Validators.email],
    joiningDate: [new Date(), Validators.required],
    gender: [null, Validators.required],
    dateOfBirth: [null, adultValidator],
    permanentAddress: buildAddressGroup(this.fb),
    sameAsPermanent: [true],
    communicationAddress: buildAddressGroup(this.fb),
    pan: ['', Validators.pattern(/^[A-Z]{5}[0-9]{4}[A-Z]$/)],
    aadhaar: ['', Validators.pattern(/^[2-9]\d{11}$/)],
  });

  /** States from the lookup master (+ the ones this staff member's addresses already use). */
  readonly stateOptions = signal<SelectOption[]>(this.lookupService.options('STATE'));

  /** Genders from the lookup master (+ this staff member's own, if since deactivated). */
  readonly genderOptions = signal<SelectOption[]>(this.buildGenderOptions());

  /** Built-in genders keep their translated label; values added in the master show as-is. */
  private buildGenderOptions(current?: string | null): SelectOption[] {
    const keys: Record<string, string> = {
      Male: 'app.label.male',
      Female: 'app.label.female',
      Other: 'app.label.other',
    };
    return this.lookupService.optionsWith('GENDER', current).map((o) => ({
      label: keys[o.value] ? this.translate.instant(keys[o.value]) : o.label,
      value: o.value,
    }));
  }

  /** Age in whole years from the Date of Birth field (null when empty). */
  get age(): number | null {
    const dob = this.form.get('dateOfBirth')?.value as Date | null;
    return dob ? yearsSince(dob) : null;
  }

  /** Upper-case PAN and strip spaces from Aadhaar as the user types. */
  normalise(field: 'pan' | 'aadhaar'): void {
    const c = this.form.get(field);
    const v = (c?.value as string) ?? '';
    const next = field === 'pan' ? v.toUpperCase().trim() : v.replace(/\s+/g, '');
    if (next !== v) c?.setValue(next);
  }

  /** Communication address is skipped (and not validated) while it mirrors the permanent one. */
  private syncCommunicationAddress(same: boolean): void {
    const group = this.form.get('communicationAddress');
    if (same) {
      group?.disable({ emitEvent: false });
    } else {
      group?.enable({ emitEvent: false });
    }
  }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = Number(idParam);
      // the list holds a masked Aadhaar; the single record has it in full
      this.service
        .fetch(this.editId)
        .then((existing) => this.patchForm(existing))
        .catch((err: unknown) => this.toastError(err));
    }

    this.syncCommunicationAddress(this.form.get('sameAsPermanent')?.value);
    this.form
      .get('sameAsPermanent')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((same: boolean) => this.syncCommunicationAddress(same));
  }

  private patchForm(existing: Staff): void {
    this.form.patchValue({
      ...existing,
      sameAsPermanent: existing.sameAsPermanent ?? true,
      joiningDate: existing.joiningDate ? new Date(existing.joiningDate) : null,
      dateOfBirth: existing.dateOfBirth ? new Date(existing.dateOfBirth) : null,
    });
    this.stateOptions.set(
      this.lookupService.optionsWith(
        'STATE',
        existing.permanentAddress?.state,
        existing.communicationAddress?.state,
      ),
    );
    this.genderOptions.set(this.buildGenderOptions(existing.gender));
    this.syncCommunicationAddress(this.form.get('sameAsPermanent')?.value);
  }

  private toastError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.title.staff'),
      detail: apiError(err),
    });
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
    const existing =
      this.editId !== null ? this.service.getById(this.editId) : undefined;

    const payload: CreateStaffRequest = {
      name: raw.name,
      // Employee ID is generated; status starts Active (editing keeps both)
      employeeId: existing?.employeeId ?? this.nextEmployeeId(),
      phone: raw.phone,
      email: raw.email,
      joiningDate: this.toIso(raw.joiningDate),
      status: existing?.status ?? 'Active',
      gender: raw.gender,
      dateOfBirth: raw.dateOfBirth ? this.toIso(raw.dateOfBirth) : undefined,
      permanentAddress: raw.permanentAddress,
      sameAsPermanent: raw.sameAsPermanent,
      communicationAddress: raw.sameAsPermanent
        ? raw.permanentAddress
        : raw.communicationAddress,
      pan: raw.pan || undefined,
      aadhaar: raw.aadhaar || undefined,
    };

    const request =
      this.isEdit && this.editId !== null
        ? this.service.update(this.editId, payload)
        : this.service.create(payload);
    request
      .then(() => {
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.title.staff'),
          detail: this.translate.instant(
            this.isEdit ? 'app.label.staff.updated' : 'app.label.staff.saved',
          ),
        });
        setTimeout(() => this.router.navigate(['/staff']), 400);
      })
      .catch((err: unknown) => this.toastError(err));
  }

  cancel(): void {
    void this.router.navigate(['/staff']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }

  /** Next free id in the EMP-0001 series. */
  private nextEmployeeId(): string {
    const max = this.service
      .getAll()
      .map((st) => Number(/^EMP-(\d+)$/.exec(st.employeeId)?.[1] ?? 0))
      .reduce((a, b) => Math.max(a, b), 0);
    return `EMP-${String(max + 1).padStart(4, '0')}`;
  }
}
