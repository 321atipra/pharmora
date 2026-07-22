import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ChartModule } from 'primeng/chart';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { StatCard } from '@/core/interface/common-stat-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';
import {
  RecentSale,
  NearExpiryItem,
} from '@/core/interface/dashboard.interface';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    TranslatePipe,
    ToastModule,
    ChartModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonStatsComponent,
    CommonFiltersComponent,
    CommonExportComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);
  private readonly datePipe = new DatePipe('en-US');

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  /** Page-level export actions. */
  readonly buttons = [ExportAction.EXCEL, ExportAction.PDF, ExportAction.CSV];

  // ── Filter state (shared `app-common-filters` bar) ─
  filters: Record<string, unknown> = {
    selectedBranch: null,
    fromDate: null,
    toDate: null,
  };

  readonly branchOptions = [
    { label: this.translate.instant('app.label.all.branches'), value: 'all' },
    { label: this.translate.instant('app.label.main.store'), value: 'main' },
    { label: this.translate.instant('app.label.city.branch'), value: 'city' },
    {
      label: this.translate.instant('app.label.highway.outlet'),
      value: 'highway',
    },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'selectedBranch',
      label: 'app.label.branch',
      type: 'select',
      placeholder: 'app.label.all',
      options: this.branchOptions,
    },
    {
      key: 'fromDate',
      label: 'app.label.from.date',
      type: 'date',
      placeholder: 'app.placeholder.from.date',
    },
    {
      key: 'toDate',
      label: 'app.label.to.date',
      type: 'date',
      placeholder: 'app.placeholder.to.date',
    },
  ];

  // ── Stat cards (mock, INR) ────────────────────────
  readonly stats = signal<StatCard[]>([
    {
      variant: 'primary',
      icon: 'fa-solid fa-cash-register',
      label: 'app.label.todays.sales',
      value: '₹ 84,250',
    },
    {
      variant: 'success',
      icon: 'fa-solid fa-indian-rupee-sign',
      label: 'app.label.collections',
      value: '₹ 76,900',
    },
    {
      variant: 'danger',
      icon: 'fa-solid fa-triangle-exclamation',
      label: 'app.label.low.stock',
      value: '23',
    },
    {
      variant: 'secondary',
      icon: 'fa-solid fa-hourglass-half',
      label: 'app.label.near.expiry',
      value: '11',
    },
    {
      variant: 'accent',
      icon: 'fa-solid fa-clipboard-check',
      label: 'app.label.pending.approvals',
      value: '6',
    },
    {
      variant: 'info',
      icon: 'fa-solid fa-hand-holding-dollar',
      label: 'app.label.outstanding.dues',
      value: '₹ 1.2L',
    },
    {
      variant: 'premium',
      icon: 'fa-solid fa-pills',
      label: 'app.label.total.medicines',
      value: '4,812',
    },
    {
      variant: 'primary',
      icon: 'fa-solid fa-truck-medical',
      label: 'app.label.suppliers',
      value: '58',
    },
  ]);

  // ── Table configs ─────────────────────────────────
  readonly RECENT_SALES_CONFIG: CommonTableConfig = {
    tableId: 'recent-sales-table',
    dataKey: 'invoice',
    hasAccordian: false,
    desktopColumns: {
      invoice: 'app.label.invoice',
      customer: 'app.title.customer',
      medicine: 'app.label.medicine',
      amount: 'app.label.amount',
      status: 'app.label.status',
    },
    tagColumns: ['status'],
    formattedColumns: { currency: ['amount'] },
    avatarKey: 'invoice',
    mobileHeader: [
      { key: 'invoice', position: 'left' },
      { key: 'customer', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      medicine: 'app.label.medicine',
      amount: 'app.label.amount',
    },
  };

  readonly NEAR_EXPIRY_CONFIG: CommonTableConfig = {
    tableId: 'near-expiry-table',
    dataKey: 'batch',
    hasAccordian: false,
    desktopColumns: {
      medicine: 'app.label.medicine',
      expiryDisplay: 'app.label.expiry.date',
      quantity: 'app.label.quantity',
      status: 'app.label.status',
    },
    tagColumns: ['status'],
    avatarKey: 'medicine',
    mobileHeader: [
      { key: 'medicine', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      expiryDisplay: 'app.label.expiry.date',
      quantity: 'app.label.quantity',
    },
  };

  // ── Recent sales table (mock) ─────────────────────
  readonly recentSales = signal<RecentSale[]>([
    {
      invoice: 'INV-20481',
      customer: 'Ramesh Iyer',
      medicine: 'Paracetamol 650mg',
      amount: 1240,
      date: '2026-07-08',
      status: 'Paid',
    },
    {
      invoice: 'INV-20480',
      customer: 'Sunita Desai',
      medicine: 'Amoxicillin 500mg',
      amount: 860,
      date: '2026-07-08',
      status: 'Pending',
    },
    {
      invoice: 'INV-20479',
      customer: 'Vikram Rao',
      medicine: 'Azithromycin 250mg',
      amount: 2150,
      date: '2026-07-07',
      status: 'Paid',
    },
    {
      invoice: 'INV-20478',
      customer: 'Meena Kapoor',
      medicine: 'Insulin Glargine',
      amount: 3480,
      date: '2026-07-07',
      status: 'Paid',
    },
    {
      invoice: 'INV-20477',
      customer: 'Arjun Menon',
      medicine: 'Cetirizine 10mg',
      amount: 320,
      date: '2026-07-06',
      status: 'Refunded',
    },
  ]);

  // ── Near-expiry table (mock) ──────────────────────
  readonly nearExpiry = signal<NearExpiryItem[]>(
    [
      {
        medicine: 'Pantoprazole 40mg',
        batch: 'PN-7741',
        expiry: '2026-08-15',
        quantity: 42,
        status: 'Critical',
      },
      {
        medicine: 'Metformin 500mg',
        batch: 'MF-3320',
        expiry: '2026-09-02',
        quantity: 120,
        status: 'Warning',
      },
      {
        medicine: 'Cough Syrup 100ml',
        batch: 'CS-1188',
        expiry: '2026-09-20',
        quantity: 30,
        status: 'Warning',
      },
      {
        medicine: 'Vitamin D3 60k',
        batch: 'VD-9002',
        expiry: '2026-08-28',
        quantity: 18,
        status: 'Critical',
      },
      {
        medicine: 'ORS Sachets',
        batch: 'OR-4510',
        expiry: '2026-10-05',
        quantity: 210,
        status: 'Watch',
      },
    ].map((item) => ({
      ...item,
      expiryDisplay: this.datePipe.transform(item.expiry, 'dd-MMM-yyyy'),
    })),
  );

  // ── Charts (mock) ─────────────────────────────────
  readonly salesTrendData = {
    labels: [
      this.translate.instant('app.label.mon'),
      this.translate.instant('app.label.tue'),
      this.translate.instant('app.label.wed'),
      this.translate.instant('app.label.thu'),
      this.translate.instant('app.label.fri'),
      this.translate.instant('app.label.sat'),
      this.translate.instant('app.label.sun'),
    ],
    datasets: [
      {
        label: this.translate.instant('app.label.sales.thousands'),
        data: [62, 78, 55, 84, 91, 120, 76],
        fill: true,
        borderColor: '#14b8a6',
        backgroundColor: 'rgba(20, 184, 166, 0.12)',
        tension: 0.4,
      },
    ],
  };

  readonly salesTrendOptions = {
    maintainAspectRatio: false,
    aspectRatio: 0.7,
    plugins: { legend: { labels: { color: '#6b7280' } } },
    scales: {
      x: { ticks: { color: '#6b7280' }, grid: { color: '#eef1f6' } },
      y: { ticks: { color: '#6b7280' }, grid: { color: '#eef1f6' } },
    },
  };

  readonly categorySalesData = {
    labels: [
      this.translate.instant('app.label.antibiotics'),
      this.translate.instant('app.label.cardiac'),
      this.translate.instant('app.label.diabetes'),
      this.translate.instant('app.label.otc'),
      this.translate.instant('app.label.wellness'),
    ],
    datasets: [
      {
        data: [28, 22, 19, 18, 13],
        backgroundColor: [
          '#14b8a6',
          '#6366f1',
          '#f43f5e',
          '#06b6d4',
          '#8b5cf6',
        ],
        hoverBackgroundColor: [
          '#0d9488',
          '#4f46e5',
          '#e11d48',
          '#0891b2',
          '#7c3aed',
        ],
      },
    ],
  };

  readonly categorySalesOptions = {
    maintainAspectRatio: false,
    aspectRatio: 0.7,
    cutout: '58%',
    plugins: { legend: { labels: { color: '#6b7280' } } },
  };

  // ── Actions ───────────────────────────────────────
  search(): void {
    this.notify();
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.notify();
  }

  onExport(_action: string): void {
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
