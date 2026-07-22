import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ReportService } from '@/core/service/report.service';
import { Report } from '@/core/interface/report.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { ReportCategory } from '@/core/constrains/report.constant';
import { LayoutService } from '@/layout/service/layout.service';

type ReportRow = Report & { lastGeneratedDisplay: string };

@Component({
  selector: 'app-report-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    ButtonModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    NgClass,
  ],
  templateUrl: './report-list.component.html',
  styleUrl: './report-list.component.scss',
})
export class ReportListComponent {
  private readonly service = inject(ReportService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);
  private readonly datePipe = new DatePipe('en-US');

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  private decorate(rows: Report[]): ReportRow[] {
    return rows.map((r) => ({
      ...r,
      lastGeneratedDisplay:
        this.datePipe.transform(r.lastGenerated, 'dd-MMM-yyyy') ?? '',
    }));
  }

  // ── Filter state ──────────────────────────────────
  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = { searchName: '', selectedCategory: null };

  readonly REPORT_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'report-list',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.report.name',
      category: 'app.label.category',
      description: 'app.label.description',
      lastGeneratedDisplay: 'app.label.last.generated',
    },
    avatarKey: 'name',
    mobileHeader: [
      { key: 'name', position: 'left' },
      { key: 'category', position: 'right' },
    ],
    mobileSubHeader: {
      description: 'app.label.description',
      lastGeneratedDisplay: 'app.label.last.generated',
    },
    tagColumns: ['category'],
    actions: [
      {
        buttonId: 'GENERATE',
        icon: 'pi pi-play',
        label: 'Generate',
        severity: 'success',
        tooltip: 'Generate',
        type: 'BUTTON',
      },
    ],
  };

  readonly categoryOptions: SelectOption[] = [
    {
      label: this.translate.instant('app.label.sales'),
      value: ReportCategory.SALES,
    },
    {
      label: this.translate.instant('app.label.purchase'),
      value: ReportCategory.PURCHASE,
    },
    {
      label: this.translate.instant('app.label.inventory'),
      value: ReportCategory.INVENTORY,
    },
    {
      label: this.translate.instant('app.label.gst'),
      value: ReportCategory.GST,
    },
    {
      label: this.translate.instant('app.label.financial'),
      value: ReportCategory.FINANCIAL,
    },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.report.name',
      type: 'text',
      placeholder: 'app.placeholder.report.name',
    },
    {
      key: 'selectedCategory',
      label: 'app.label.category',
      type: 'select',
      placeholder: 'app.placeholder.category',
      options: this.categoryOptions,
    },
  ];

  readonly reports = signal<ReportRow[]>(this.decorate(this.service.getAll()));

  private refresh(): void {
    this.reports.set(this.decorate(this.applyFilters(this.service.getAll())));
  }

  private applyFilters(rows: Report[]): Report[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const category =
      (this.filters['selectedCategory'] as string | null) ?? null;
    return rows.filter((r) => {
      if (name && !r.name.toLowerCase().includes(name)) return false;
      if (category && r.category !== category) return false;
      return true;
    });
  }

  search(): void {
    this.refresh();
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.refresh();
  }

  generateReport(row: Report): void {
    this.router.navigate(['/report/generate', row.id]);
  }

  handleAction(event: { action: string; row: Report }): void {
    if (event.action === 'GENERATE') {
      this.generateReport(event.row);
    }
  }

  trackById(_: number, row: Report): number {
    return row.id;
  }

  onExport(): void {
    this.notify();
  }

  private notify(): void {
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.label.export'),
      detail: this.translate.instant('app.label.backend.pending'),
    });
  }
}
