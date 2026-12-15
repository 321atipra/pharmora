import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { environment } from '../../../../environments/environment';
import { AuthService } from '@/core/service/auth.service';
import { apiError } from '@/core/service/api.service';

/** At least 8 characters with a letter, a number and a special character. */
/** Toast channel shared by the page and the pop-up (avoids duplicate toasts). */
export const PASSWORD_TOAST_KEY = 'password';

const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

function passwordMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm
    ? { passwordMismatch: true }
    : null;
}

@Component({
  selector: 'app-change-password',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
  ],
  templateUrl: './change-password.component.html',
  styleUrl: './change-password.component.scss',
})
export class ChangePasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly auth = inject(AuthService);

  /** True when shown inside the user-menu pop-up instead of as a full page. */
  readonly embedded = input(false);
  /** Emitted (embedded mode) when the pop-up should close. */
  readonly closed = output<void>();

  readonly submitted = signal(false);
  /** True while the change is being sent to the server. */
  readonly saving = signal(false);
  readonly appName = environment.appName;
  /** Which password fields are currently shown as plain text. */
  private readonly visible = signal<Record<string, boolean>>({});

  readonly form: FormGroup = this.fb.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.pattern(PASSWORD_RULE),
        ],
      ],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordMatch },
  );

  hasError(field: string, error = 'required'): boolean {
    const control = this.form.get(field);
    return (
      !!control && control.hasError(error) && (control.dirty || control.touched)
    );
  }

  showMismatch(): boolean {
    return (
      this.form.hasError('passwordMismatch') &&
      !this.form.get('confirmPassword')?.hasError('required')
    );
  }

  isVisible(field: string): boolean {
    return !!this.visible()[field];
  }

  toggle(field: string): void {
    this.visible.update((v) => ({ ...v, [field]: !v[field] }));
  }

  cancel(): void {
    if (this.embedded()) {
      this.closed.emit();
      return;
    }
    void this.router.navigate(['/']);
  }

  submit(): void {
    this.submitted.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.saving()) return;
    const { currentPassword, newPassword } = this.form.getRawValue() as {
      currentPassword: string;
      newPassword: string;
    };
    this.saving.set(true);
    this.auth
      .changePassword(currentPassword, newPassword)
      .then(() => {
        this.messageService.add({
          key: PASSWORD_TOAST_KEY,
          severity: 'success',
          summary: this.translate.instant('app.title.password.changed'),
          detail: this.translate.instant('app.title.password.changed.detail'),
        });
        this.form.reset();
        this.submitted.set(false);
        if (this.embedded()) {
          this.closed.emit();
          return;
        }
        setTimeout(() => this.router.navigate(['/']), 1200);
      })
      .catch((err: unknown) =>
        this.messageService.add({
          key: PASSWORD_TOAST_KEY,
          severity: 'error',
          summary: this.translate.instant('app.title.change.password'),
          detail: apiError(err),
        }),
      )
      .finally(() => this.saving.set(false));
  }
}
