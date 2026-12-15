import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { apiError } from '../../../core/service/api.service';
import { AuthService } from '../../../core/service/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    CheckboxModule,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  readonly showPassword = signal(false);
  readonly submitted = signal(false);
  readonly loading = signal(false);

  readonly form: FormGroup = this.fb.group({
    userName: ['', Validators.required],
    password: ['', Validators.required],
    rememberMe: [false],
  });

  readonly currentLang = signal<string>(
    this.translate.getCurrentLang() || 'en',
  );
  readonly languages = [
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'or', label: 'ଓଡ଼ିଆ' },
  ];
  readonly langOpen = signal(false);
  /** mobile-only 2-step flow: 1 = brand intro, 2 = login form */
  readonly mobileStep = signal(1);
  readonly currentLangLabel = computed(
    () =>
      this.languages.find((l) => l.code === this.currentLang())?.label ??
      'English',
  );

  hasError(field: string, error: string = 'required'): boolean {
    const control = this.form.get(field);
    return (
      !!control && control.hasError(error) && (control.dirty || control.touched)
    );
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  nextStep(): void {
    this.mobileStep.set(2);
  }

  prevStep(): void {
    this.mobileStep.set(1);
  }

  toggleLang(): void {
    this.langOpen.update((v) => !v);
  }

  selectLang(code: string): void {
    this.translate.use(code);
    localStorage.setItem('app.lang', code);
    this.currentLang.set(code);
    this.langOpen.set(false);
  }

  onLangBlur(event: FocusEvent): void {
    const container = event.currentTarget as HTMLElement;
    if (!container.contains(event.relatedTarget as Node)) {
      this.langOpen.set(false);
    }
  }

  doLogIn(): void {
    this.submitted.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.title.login.failed'),
        detail: this.translate.instant('app.error.login.empty'),
      });
      return;
    }

    this.loading.set(true);
    const { userName, password } = this.form.getRawValue();
    this.auth
      .login(String(userName ?? ''), String(password ?? ''))
      .then(() => this.router.navigate(['/']))
      .catch((err: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: this.translate.instant('app.title.login.failed'),
          detail: apiError(err),
        }),
      )
      .finally(() => this.loading.set(false));
  }
}
