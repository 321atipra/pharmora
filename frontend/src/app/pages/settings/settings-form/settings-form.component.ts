import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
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
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { SettingGroupName } from '@/core/constrains/settings.constant';
import { SettingsService } from '@/core/service/settings.service';
import { UpdateStoreProfileRequest } from '@/core/interface/settings.interface';
import { SelectOption } from '@/core/interface/select-option.interface';

/** GST format: 2-digit state + 10-char PAN + 1 entity + Z + 1 checksum. */
const GSTIN_PATTERN =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

@Component({
  selector: 'app-settings-form',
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
    WrapSelectComponent,
  ],
  templateUrl: './settings-form.component.html',
  styleUrl: './settings-form.component.scss',
})
export class SettingsFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(SettingsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  editId: number | null = null;
  readonly groupName = signal<string>('');

  readonly gstSlabOptions: SelectOption<string | number>[] = [
    { label: '0%', value: 0 },
    { label: '5%', value: 5 },
    { label: '12%', value: 12 },
    { label: '18%', value: 18 },
    { label: '28%', value: 28 },
  ];
  readonly currencyOptions: SelectOption<string | number>[] = [
    { label: this.translate.instant('app.label.inr'), value: 'INR' },
    { label: this.translate.instant('app.label.usd'), value: 'USD' },
  ];

  readonly form: FormGroup = this.fb.group({
    storeName: ['', Validators.required],
    drugLicenseNo: ['', Validators.required],
    gstin: ['', Validators.pattern(GSTIN_PATTERN)],
    address: [''],
    phone: ['', Validators.pattern(/^[6-9]\d{9}$/)],
    email: ['', Validators.email],
    invoicePrefix: ['', Validators.required],
    defaultGstSlab: [null, Validators.required],
    currency: ['INR', Validators.required],
    lowStockAlert: [0, Validators.min(0)],
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (!idParam) return;

    this.editId = Number(idParam);
    const group = this.service.getById(this.editId);
    const profile = this.service.getProfile();

    // Patch the shared store profile as the baseline.
    this.form.patchValue(profile);

    if (group) {
      this.groupName.set(group.name);
      // For non-Store-Profile groups, seed the store name from the group name.
      if (group.name !== SettingGroupName.STORE_PROFILE) {
        this.form.patchValue({ storeName: group.name });
      }
    }
  }

  get isStoreProfile(): boolean {
    return this.groupName() === SettingGroupName.STORE_PROFILE;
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
        summary: this.translate.instant('app.title.settings'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    if (this.editId !== null) {
      this.service.update(
        this.editId,
        this.form.getRawValue() as UpdateStoreProfileRequest,
      );
    }

    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.settings'),
      detail: this.translate.instant('app.label.settings.updated'),
    });

    setTimeout(() => this.router.navigate(['/settings']), 400);
  }

  cancel(): void {
    this.router.navigate(['/settings']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
