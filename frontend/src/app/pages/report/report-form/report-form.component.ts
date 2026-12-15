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
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { ReportService } from '@/core/service/report.service';
import { GenerateReportRequest } from '@/core/interface/report.interface';
import { SelectOption } from '@/core/interface/select-option.interface';

@Component({
  selector: 'app-report-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    BreadcrumbsComponent,
    WrapSelectComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './report-form.component.html',
  styleUrl: './report-form.component.scss',
})
export class ReportFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ReportService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  readonly reportOptions: SelectOption[] = this.service
    .getAll()
    .map((r) => ({ label: r.name, value: r.name }));

  readonly formatOptions: SelectOption[] = [
    { label: this.translate.instant('app.label.pdf'), value: 'PDF' },
    { label: this.translate.instant('app.label.excel'), value: 'Excel' },
    { label: this.translate.instant('app.label.csv'), value: 'CSV' },
  ];

  readonly form: FormGroup = this.fb.group({
    reportType: [null, Validators.required],
    dateFrom: [null, Validators.required],
    dateTo: [null, Validators.required],
    format: ['PDF', Validators.required],
  });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const existing = this.service.getById(Number(idParam));
      if (existing) {
        this.form.patchValue({
          reportType: existing.name,
          format: existing.format,
        });
      }
    }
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
        summary: this.translate.instant('app.title.report'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const payload = this.form.getRawValue() as GenerateReportRequest;
    this.service.generate(payload);

    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.title.report'),
      detail: this.translate.instant('app.label.report.pending'),
    });

    setTimeout(() => this.router.navigate(['/report']), 400);
  }

  cancel(): void {
    void this.router.navigate(['/report']);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
