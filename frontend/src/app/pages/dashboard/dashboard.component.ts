import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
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
import {
  RecentSale,
  NearExpiryItem,
} from '@/core/interface/dashboard.interface';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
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
  private readonly datePipe = new DatePipe('en-US');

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
  // Labels come from translate.stream so they update once the language
  // files load (translate.instant in a field initialiser ran too early and
  // showed raw keys such as "app.label.mon").
  private readonly dayKeys = [
    'app.label.mon',
    'app.label.tue',
    'app.label.wed',
    'app.label.thu',
    'app.label.fri',
    'app.label.sat',
    'app.label.sun',
  ];
  private readonly categoryDefs = [
    { key: 'app.label.antibiotics', value: 28, color: '#14b8a6', hover: '#0d9488' },
    { key: 'app.label.cardiac', value: 22, color: '#8b5cf6', hover: '#7c3aed' },
    { key: 'app.label.diabetes', value: 19, color: '#f43f5e', hover: '#e11d48' },
    { key: 'app.label.otc', value: 18, color: '#06b6d4', hover: '#0891b2' },
    { key: 'app.label.wellness', value: 13, color: '#a78bfa', hover: '#8b5cf6' },
  ];
  private readonly labels = toSignal(
    this.translate.stream([
      ...this.dayKeys,
      ...this.categoryDefs.map((c) => c.key),
      'app.label.sales.thousands',
    ]),
    { initialValue: {} as Record<string, string> },
  );
  private label(key: string): string {
    return (this.labels() as Record<string, string>)[key] ?? '';
  }

  readonly salesTrendData = computed(() => ({
    labels: this.dayKeys.map((k) => this.label(k)),
    datasets: [
      {
        label: this.label('app.label.sales.thousands'),
        data: [62, 78, 55, 84, 91, 120, 76],
        fill: true,
        borderColor: '#14b8a6',
        borderWidth: 3,
        pointBackgroundColor: '#ffffff',
        pointBorderColor: '#14b8a6',
        pointBorderWidth: 2,
        pointRadius: 4,
        tension: 0.45,
        // Teal fill fading to transparent towards the x-axis.
        backgroundColor: (ctx: {
          chart: { ctx: CanvasRenderingContext2D; chartArea?: { top: number; bottom: number } };
        }) => {
          const area = ctx.chart.chartArea;
          if (!area) return 'rgba(20, 184, 166, 0.15)';
          const g = ctx.chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
          g.addColorStop(0, 'rgba(20, 184, 166, 0.30)');
          g.addColorStop(1, 'rgba(20, 184, 166, 0.02)');
          return g;
        },
      },
    ],
  }));

  readonly salesTrendOptions = {
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: { color: '#6b7280', usePointStyle: true, boxHeight: 8 },
      },
    },
    scales: {
      x: { ticks: { color: '#6b7280' }, grid: { display: false } },
      y: { ticks: { color: '#6b7280' }, grid: { color: '#eef1f6' } },
    },
  };

  /** Legend rows beside the doughnut, with each slice's share in %. */
  readonly categories = computed(() => {
    const total = this.categoryDefs.reduce((sum, c) => sum + c.value, 0);
    return this.categoryDefs.map((c) => ({
      key: c.key,
      label: this.label(c.key),
      color: c.color,
      pct: Math.round((c.value / total) * 100),
    }));
  });

  readonly categorySalesData = computed(() => ({
    labels: this.categoryDefs.map((c) => this.label(c.key)),
    datasets: [
      {
        data: this.categoryDefs.map((c) => c.value),
        backgroundColor: this.categoryDefs.map((c) => c.color),
        hoverBackgroundColor: this.categoryDefs.map((c) => c.hover),
        borderColor: '#ffffff',
        borderWidth: 3,
      },
    ],
  }));

  readonly categorySalesOptions = {
    maintainAspectRatio: false,
    cutout: '62%',
    // The custom legend beside the chart replaces Chart.js's own.
    plugins: { legend: { display: false } },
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
