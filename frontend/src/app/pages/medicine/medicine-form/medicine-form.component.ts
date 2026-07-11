import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnDestroy,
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
import { Subject, takeUntil } from 'rxjs';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { MedicineService } from '@/core/service/medicine.service';
import {
  CreateMedicineRequest,
  ScheduleType,
} from '@/core/interface/medicine.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import {
  MedicinePackType,
  MedicinePrescriptionRequired,
  MedicineScheduleType,
  MedicineUnitOfMeasure,
} from '@/core/constrains/medicine.constant';

@Component({
  selector: 'app-medicine-form',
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
  ],
  templateUrl: './medicine-form.component.html',
  styleUrl: './medicine-form.component.scss',
})
export class MedicineFormComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(MedicineService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly destroy$ = new Subject<void>();

  editId: number | null = null;

  private readonly scheduleLocked: ScheduleType[] = [
    MedicineScheduleType.H,
    MedicineScheduleType.H1,
    MedicineScheduleType.X,
  ];

  readonly categoryOptions: SelectOption<string | number>[] = [
    { label: 'Analgesics', value: 'Analgesics' },
    { label: 'Antibiotics', value: 'Antibiotics' },
    { label: 'Antacids', value: 'Antacids' },
    { label: 'Antihistamines', value: 'Antihistamines' },
    { label: 'Antidiabetics', value: 'Antidiabetics' },
    { label: 'Vitamins', value: 'Vitamins' },
    { label: 'Psychotropics', value: 'Psychotropics' },
    { label: 'Electrolytes', value: 'Electrolytes' },
  ];
  readonly scheduleOptions: SelectOption<string | number>[] = [
    { label: 'OTC', value: MedicineScheduleType.OTC },
    { label: 'H', value: MedicineScheduleType.H },
    { label: 'H1', value: MedicineScheduleType.H1 },
    { label: 'X', value: MedicineScheduleType.X },
  ];
  readonly prescriptionOptions: SelectOption<string | number>[] = [
    { label: 'Yes', value: MedicinePrescriptionRequired.YES },
    { label: 'No', value: MedicinePrescriptionRequired.NO },
  ];
  readonly gstOptions: SelectOption<string | number>[] = [
    { label: '0%', value: 0 },
    { label: '5%', value: 5 },
    { label: '12%', value: 12 },
    { label: '18%', value: 18 },
    { label: '28%', value: 28 },
  ];
  readonly uomOptions: SelectOption<string | number>[] = [
    { label: 'Tablet', value: MedicineUnitOfMeasure.TABLET },
    { label: 'Capsule', value: MedicineUnitOfMeasure.CAPSULE },
    { label: 'Vial', value: MedicineUnitOfMeasure.VIAL },
    { label: 'Sachet', value: MedicineUnitOfMeasure.SACHET },
    { label: 'Bottle', value: MedicineUnitOfMeasure.BOTTLE },
    { label: 'Tube', value: MedicineUnitOfMeasure.TUBE },
  ];
  readonly packOptions: SelectOption<string | number>[] = [
    { label: 'Strip', value: MedicinePackType.STRIP },
    { label: 'Box', value: MedicinePackType.BOX },
    { label: 'Loose', value: MedicinePackType.LOOSE },
  ];
  readonly statusOptions: SelectOption<string | number>[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  readonly form: FormGroup = this.fb.group({
    genericName: ['', Validators.required],
    brandName: ['', Validators.required],
    manufacturer: ['', Validators.required],
    category: [null, Validators.required],
    subCategory: [''],
    scheduleType: [null, Validators.required],
    prescriptionRequired: [
      MedicinePrescriptionRequired.NO,
      Validators.required,
    ],
    hsnCode: ['', [Validators.required, Validators.pattern(/^\d{4,8}$/)]],
    gstSlab: [null, Validators.required],
    unitOfMeasure: [null, Validators.required],
    packType: [null, Validators.required],
    baseUnitConversionFactor: [1, [Validators.required, Validators.min(1)]],
    reorderLevel: [0, [Validators.required, Validators.min(0)]],
    rackLocation: [''],
    barcode: ['', Validators.required],
    mrp: [null, [Validators.required, Validators.min(0)]],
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

    this.applyScheduleLock(this.form.get('scheduleType')?.value);

    this.form
      .get('scheduleType')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((value: ScheduleType) => this.applyScheduleLock(value));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /** BR-MED-03 — H/H1/X force Prescription Required = Yes and lock the field. */
  private applyScheduleLock(schedule: ScheduleType | null): void {
    const control = this.form.get('prescriptionRequired');
    if (!control) return;
    if (schedule && this.scheduleLocked.includes(schedule)) {
      control.setValue(MedicinePrescriptionRequired.YES);
      control.disable();
    } else {
      control.enable();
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
        summary: this.translate.instant('app.title.medicine'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const payload = this.form.getRawValue() as CreateMedicineRequest;

    // BR-MED-04 — barcode must be unique across Active medicines.
    if (
      payload.status === StatusConstant.ACTIVE &&
      this.service.isBarcodeTaken(payload.barcode, this.editId ?? undefined)
    ) {
      this.form.get('barcode')?.setErrors({ duplicate: true });
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.medicine'),
        detail: this.translate.instant('app.error.barcode.duplicate'),
      });
      return;
    }

    if (this.isEdit && this.editId !== null) {
      this.service.update(this.editId, payload);
    } else {
      this.service.create({ ...payload, inUse: false });
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.medicine'),
      detail: this.translate.instant(
        this.isEdit ? 'app.label.medicine.updated' : 'app.label.medicine.saved',
      ),
    });

    setTimeout(() => this.router.navigate(['/medicine']), 400);
  }

  cancel(): void {
    this.router.navigate(['/medicine']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
