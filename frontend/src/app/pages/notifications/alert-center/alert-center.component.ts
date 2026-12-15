import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';
import { StatCard } from '@/core/interface/common-stat-config';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';
import {
  CommonTableConfig,
  TableAction,
} from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { NotificationService } from '@/core/service/notification.service';
import { apiError } from '@/core/service/api.service';
import { AppNotification } from '@/core/interface/notification.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import {
  AlertCategory,
  AlertSeverity,
  ReadStatus,
} from '@/core/constrains/notification.constant';

const ALERT_ACTION = {
  MARK_READ: 'MARK_READ',
  ACKNOWLEDGE: 'ACKNOWLEDGE',
} as const;

type AlertRow = AppNotification & {
  received: string | null;
  state: string;
  actions: TableAction[];
};

@Component({
  selector: 'app-alert-center',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    CommonStatsComponent,
    NgClass,
  ],
  templateUrl: './alert-center.component.html',
  styleUrl: './alert-center.component.scss',
})
export class AlertCenterComponent {
  private readonly service = inject(NotificationService);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  // ── Filter state ──────────────────────────────────
  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    selectedCategory: null,
    selectedSeverity: null,
    selectedRead: null,
    dateFrom: null,
    dateTo: null,
  };

  readonly categoryOptions: SelectOption<AlertCategory>[] = [
    {
      label: this.translate.instant('app.label.stock.low'),
      value: AlertCategory.LOW_STOCK,
    },
    {
      label: this.translate.instant('app.label.expiry.near'),
      value: AlertCategory.NEAR_EXPIRY,
    },
    {
      label: this.translate.instant('app.label.expired'),
      value: AlertCategory.EXPIRED,
    },
    {
      label: this.translate.instant('app.label.po.approval'),
      value: AlertCategory.PO_APPROVAL,
    },
    {
      label: this.translate.instant('app.label.discount.approval'),
      value: AlertCategory.DISCOUNT_APPROVAL,
    },
    {
      label: this.translate.instant('app.label.payment.due'),
      value: AlertCategory.PAYMENT_DUE,
    },
    {
      label: this.translate.instant('app.label.credit.limit'),
      value: AlertCategory.CREDIT_LIMIT,
    },
    {
      label: this.translate.instant('app.label.system'),
      value: AlertCategory.SYSTEM,
    },
  ];
  readonly severityOptions: SelectOption<AlertSeverity>[] = [
    {
      label: this.translate.instant('app.label.info'),
      value: AlertSeverity.INFO,
    },
    {
      label: this.translate.instant('app.label.warning'),
      value: AlertSeverity.WARNING,
    },
    {
      label: this.translate.instant('app.label.critical'),
      value: AlertSeverity.CRITICAL,
    },
  ];
  readonly readOptions: SelectOption<ReadStatus>[] = [
    {
      label: this.translate.instant('app.label.unread'),
      value: ReadStatus.UNREAD,
    },
    { label: this.translate.instant('app.label.read'), value: ReadStatus.READ },
  ];

  readonly exportButtons = [
    ExportAction.MARK_ALL_READ,
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'selectedCategory',
      label: 'app.label.category',
      type: 'select',
      placeholder: 'app.placeholder.category',
      options: this.categoryOptions,
    },
    {
      key: 'selectedSeverity',
      label: 'app.label.severity',
      type: 'select',
      placeholder: 'app.placeholder.severity',
      options: this.severityOptions,
    },
    {
      key: 'selectedRead',
      label: 'app.label.read.status',
      type: 'select',
      placeholder: 'app.placeholder.read.status',
      options: this.readOptions,
    },
    {
      key: 'dateFrom',
      label: 'app.label.from.date',
      type: 'date',
      placeholder: 'app.placeholder.from.date',
    },
    {
      key: 'dateTo',
      label: 'app.label.to.date',
      type: 'date',
      placeholder: 'app.placeholder.to.date',
    },
  ];

  private readonly datePipe = new DatePipe('en-US');

  readonly alerts = signal<AlertRow[]>(this.toRows(this.service.getAll()));

  readonly ALERT_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'alert-center-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      severity: 'app.label.severity',
      category: 'app.label.category',
      title: 'app.label.alert',
      channel: 'app.label.channel',
      received: 'app.label.received',
      state: 'app.label.state',
    },
    tagColumns: ['severity', 'state'],
    avatarKey: 'title',
    mobileHeader: [
      { key: 'title', position: 'left' },
      { key: 'category', position: 'left' },
      { key: 'severity', position: 'right' },
    ],
    mobileSubHeader: {
      channel: 'app.label.channel',
      received: 'app.label.received',
      state: 'app.label.state',
    },
  };

  private toRows(rows: AppNotification[]): AlertRow[] {
    return rows.map((n) => ({
      ...n,
      received: this.datePipe.transform(n.createdAt, 'dd-MMM-yyyy, HH:mm'),
      state: this.translate.instant(this.stateKey(n)),
      actions: this.buildActions(n),
    }));
  }

  private stateKey(n: AppNotification): string {
    if (n.acknowledged) return 'app.label.acknowledged.alerts';
    return n.read ? 'app.label.read' : 'app.label.unread';
  }

  private buildActions(n: AppNotification): TableAction[] {
    const actions: TableAction[] = [];
    if (!n.read) {
      actions.push({
        buttonId: ALERT_ACTION.MARK_READ,
        icon: 'pi pi-eye',
        severity: 'info',
        tooltip: this.translate.instant('app.label.mark.read'),
        type: 'BUTTON',
      });
    }
    if (!n.acknowledged) {
      actions.push({
        buttonId: ALERT_ACTION.ACKNOWLEDGE,
        icon: 'pi pi-check',
        severity: 'success',
        tooltip: this.translate.instant('app.label.acknowledge'),
        type: 'BUTTON',
      });
    }
    return actions;
  }

  handleAction(event: { action: string; row: AlertRow }): void {
    if (event.action === ALERT_ACTION.MARK_READ) {
      void this.markRead(event.row);
    } else if (event.action === ALERT_ACTION.ACKNOWLEDGE) {
      void this.acknowledge(event.row);
    }
  }

  private refresh(): void {
    this.alerts.set(this.toRows(this.applyFilters(this.service.getAll())));
  }

  private applyFilters(rows: AppNotification[]): AppNotification[] {
    const selectedCategory = this.filters[
      'selectedCategory'
    ] as AlertCategory | null;
    const selectedSeverity = this.filters[
      'selectedSeverity'
    ] as AlertSeverity | null;
    const selectedRead = this.filters['selectedRead'] as ReadStatus | null;
    const dateFrom = this.filters['dateFrom'] as Date | null;
    const dateTo = this.filters['dateTo'] as Date | null;
    return rows.filter((n) => {
      if (selectedCategory && n.category !== selectedCategory) return false;
      if (selectedSeverity && n.severity !== selectedSeverity) return false;
      if (selectedRead === ReadStatus.READ && !n.read) return false;
      if (selectedRead === ReadStatus.UNREAD && n.read) return false;
      const created = new Date(n.createdAt);
      if (dateFrom && created < this.startOfDay(dateFrom)) return false;
      if (dateTo && created > this.endOfDay(dateTo)) return false;
      return true;
    });
  }

  private startOfDay(d: Date): Date {
    const copy = new Date(d);
    copy.setHours(0, 0, 0, 0);
    return copy;
  }

  private endOfDay(d: Date): Date {
    const copy = new Date(d);
    copy.setHours(23, 59, 59, 999);
    return copy;
  }

  search(): void {
    this.refresh();
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.refresh();
  }

  // ── Summary cards (computed live from the service) ─────
  readonly unreadCount = computed(() => this.service.unreadCount());

  readonly criticalCount = computed(() => this.service.criticalCount());

  readonly acknowledgedCount = computed(() => this.service.acknowledgedCount());

  readonly totalCount = computed(() => this.service.getAll().length);

  readonly stats = computed<StatCard[]>(() => [
    {
      label: 'app.label.unread.alerts',
      value: this.unreadCount(),
      icon: 'pi pi-bell',
      variant: 'info',
    },
    {
      label: 'app.label.critical.alerts',
      value: this.criticalCount(),
      icon: 'pi pi-exclamation-triangle',
      variant: 'danger',
    },
    {
      label: 'app.label.acknowledged.alerts',
      value: this.acknowledgedCount(),
      icon: 'pi pi-check-circle',
      variant: 'success',
    },
    {
      label: 'app.label.total.alerts',
      value: this.totalCount(),
      icon: 'pi pi-inbox',
      variant: 'accent',
    },
  ]);

  // ── Actions ────────────────────────────────────────────
  async markRead(row: AppNotification): Promise<void> {
    try {
      await this.service.markRead(row.id);
    } catch (err) {
      this.showError(err);
      return;
    }
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.alert.center'),
      detail: this.translate.instant('app.label.marked.read'),
    });
  }

  async acknowledge(row: AppNotification): Promise<void> {
    try {
      await this.service.acknowledge(row.id);
    } catch (err) {
      this.showError(err);
      return;
    }
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.alert.center'),
      detail: this.translate.instant('app.label.alert.acknowledged'),
    });
  }

  confirmMarkAllRead(): void {
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog primary',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          headerIcon: 'fa-solid fa-circle-check',
          message: this.translate.instant('app.error.mark.all.confirm'),
          submitButton: this.translate.instant('app.label.mark.all.read'),
          submitIcon: 'pi pi-check',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => void this.markAllRead(),
    );
  }

  private async markAllRead(): Promise<void> {
    try {
      await this.service.markAllRead();
    } catch (err) {
      this.showError(err);
      return;
    }
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.alert.center'),
      detail: this.translate.instant('app.label.all.marked.read'),
    });
  }

  private showError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.title.alert.center'),
      detail: apiError(err),
    });
  }

  onExport(action: string): void {
    if (action === ExportAction.MARK_ALL_READ) {
      this.confirmMarkAllRead();

    }
  }

}
