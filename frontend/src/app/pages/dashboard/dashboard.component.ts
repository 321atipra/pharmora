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
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SelectModule } from 'primeng/select';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { StatCard } from '@/core/interface/common-stat-config';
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
    FormsModule,
    RouterLink,
    SelectModule,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly datePipe = new DatePipe('en-US');

  // ── Period picker (top right) ─────────────────────
  readonly periodOptions = [
    { label: 'app.label.today', value: 'today' },
    { label: 'app.label.last.7.days', value: '7d' },
    { label: 'app.label.last.30.days', value: '30d' },
    { label: 'app.label.this.month', value: 'month' },
  ];
  period = '30d';

  // ── Stat cards (mock, INR) ────────────────────────
  readonly stats = signal<StatCard[]>([
    {
      variant: 'success',
      icon: 'fa-solid fa-sack-dollar',
      label: 'app.label.todays.sales',
      value: '₹ 84,250',
      trend: 12.5,
      trendLabel: 'app.label.vs.previous.day',
    },
    {
      variant: 'info',
      icon: 'fa-solid fa-coins',
      label: 'app.label.total.sales',
      value: '₹ 24,76,900',
      trend: 8.2,
      trendLabel: 'app.label.vs.last.30.days',
    },
    {
      variant: 'premium',
      icon: 'fa-solid fa-cube',
      label: 'app.label.total.medicines',
      value: '4,812',
      trend: 1.4,
      trendLabel: 'app.label.vs.last.30.days',
    },
    {
      variant: 'danger',
      icon: 'fa-solid fa-triangle-exclamation',
      label: 'app.label.low.stock',
      value: '23',
      trend: -20.7,
      trendLabel: 'app.label.vs.last.30.days',
    },
    {
      variant: 'warning',
      icon: 'fa-solid fa-hourglass-half',
      label: 'app.label.near.expiry',
      value: '11',
      trend: -8.3,
      trendLabel: 'app.label.vs.last.30.days',
    },
    {
      variant: 'primary',
      icon: 'fa-solid fa-truck',
      label: 'app.label.suppliers',
      value: '58',
      trend: 3.6,
      trendLabel: 'app.label.vs.last.30.days',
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
      batch: 'app.label.batch.no',
      expiryDisplay: 'app.label.expiry.date',
      quantity: 'app.label.quantity',
    },
    mobileHeader: [
      { key: 'medicine', position: 'left' },
      { key: 'quantity', position: 'right' },
    ],
    mobileSubHeader: {
      batch: 'app.label.batch.no',
      expiryDisplay: 'app.label.expiry.date',
    },
  };

  // ── Recent sales table (mock) ─────────────────────
  readonly recentSales = signal<RecentSale[]>([
    { invoice: 'INV-10056', customer: 'Ramesh Iyer', medicine: 'Paracetamol 500 mg', amount: 450, date: '2026-12-11', status: 'Completed' },
    { invoice: 'INV-10055', customer: 'Sunita Sharma', medicine: 'Atorvastatin 10 mg', amount: 1250, date: '2026-12-11', status: 'Completed' },
    { invoice: 'INV-10054', customer: 'Anil Deshmukh', medicine: 'Metformin 500 mg', amount: 880, date: '2026-12-10', status: 'Completed' },
    { invoice: 'INV-10053', customer: 'Priya Nair', medicine: 'Omeprazole 20 mg', amount: 320, date: '2026-12-10', status: 'Completed' },
    { invoice: 'INV-10052', customer: 'CareWell Clinic', medicine: 'Amoxicillin 500 mg', amount: 1980, date: '2026-12-09', status: 'Completed' },
  ]);

  // ── Near-expiry table (mock) ──────────────────────
  readonly nearExpiry = signal<NearExpiryItem[]>(
    [
      { medicine: 'Amoxicillin 500 mg', batch: 'AMX2401', expiry: '2026-12-30', quantity: 24, status: 'Near Expiry' },
      { medicine: 'Cetirizine 10 mg', batch: 'CET2408', expiry: '2027-01-02', quantity: 36, status: 'Near Expiry' },
      { medicine: 'Pantoprazole 40 mg', batch: 'PAN2403', expiry: '2027-01-05', quantity: 18, status: 'Near Expiry' },
      { medicine: 'Azithromycin 500 mg', batch: 'AZI2407', expiry: '2027-01-07', quantity: 20, status: 'Near Expiry' },
      { medicine: 'Montelukast 10 mg', batch: 'MON2406', expiry: '2027-01-10', quantity: 15, status: 'Near Expiry' },
    ].map((item) => ({
      ...item,
      expiryDisplay: this.datePipe.transform(item.expiry, 'dd MMM yyyy'),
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
    { key: 'app.label.antibiotics', value: 715380, color: '#14b8a6', hover: '#0d9488' },
    { key: 'app.label.cardiac', value: 512420, color: '#6366f1', hover: '#4f46e5' },
    { key: 'app.label.diabetes', value: 436190, color: '#f43f5e', hover: '#e11d48' },
    { key: 'app.label.otc', value: 408600, color: '#0ea5e9', hover: '#0284c7' },
    { key: 'app.label.wellness', value: 402310, color: '#a855f7', hover: '#9333ea' },
  ];
  private readonly inr = new Intl.NumberFormat('en-IN');
  /** Sum of all categories, shown in the doughnut's centre (₹ 24,76,900). */
  readonly categoryTotal = this.inr.format(
    this.categoryDefs.reduce((sum, c) => sum + c.value, 0),
  );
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
      y: {
        suggestedMin: 50,
        ticks: { color: '#6b7280', stepSize: 10 },
        grid: { color: '#eef1f6' },
      },
    },
  };

  /** Legend rows beside the doughnut, with each slice's share in %. */
  readonly categories = computed(() => {
    const total = this.categoryDefs.reduce((sum, c) => sum + c.value, 0);
    return this.categoryDefs.map((c) => ({
      key: c.key,
      label: this.label(c.key),
      color: c.color,
      amount: this.inr.format(c.value),
      pct: ((c.value / total) * 100).toFixed(1),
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
    cutout: '58%',
    // The custom legend beside the chart replaces Chart.js's own.
    plugins: { legend: { display: false } },
  };

  // ── Actions ───────────────────────────────────────
  onPeriodChange(): void {
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.label.filters'),
      detail: this.translate.instant('app.label.backend.pending'),
    });
  }
}
