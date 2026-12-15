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
import { ActionConstant } from '@/core/constrains/action-constant';
import { SettingGroupName } from '@/core/constrains/settings.constant';
import { SettingsService } from '@/core/service/settings.service';
import { apiError } from '@/core/service/api.service';
import { UpdateStoreProfileRequest } from '@/core/interface/settings.interface';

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

  readonly form: FormGroup = this.fb.group({
    storeName: ['', Validators.required],
    drugLicenseNo: ['', Validators.required],
    gstin: ['', [Validators.required, Validators.pattern(GSTIN_PATTERN)]],
    address: ['', Validators.required],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', [Validators.required, Validators.email]],
    invoicePrefix: [
      '',
      [Validators.required, Validators.pattern(/^[A-Z]{2,10}$/)],
    ],
    nearExpiryDays: [
      90,
      [Validators.required, Validators.min(1), Validators.max(365)],
    ],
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

    this.service
      .update(this.form.getRawValue() as UpdateStoreProfileRequest)
      .then(() => {
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.title.settings'),
          detail: this.translate.instant('app.label.settings.updated'),
        });
        setTimeout(() => this.router.navigate(['/settings']), 400);
      })
      .catch((err: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: this.translate.instant('app.title.settings'),
          detail: apiError(err),
        }),
      );
  }

  cancel(): void {
    void this.router.navigate(['/settings']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
