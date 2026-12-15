import {
  ChangeDetectionStrategy,
  Component,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { FilterField } from '@/core/interface/common-filter-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { AuditService } from '@/core/service/audit.service';
import { apiError } from '@/core/service/api.service';
import { AuditLog } from '@/core/interface/audit.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { AuditActionType } from '@/core/constrains/audit.constant';
import { LayoutService } from '@/layout/service/layout.service';
import { ActionSeverityPipe } from './action-severity.pipe';

/** Audit row plus the preformatted timestamp the config-mode table renders. */
type AuditRow = AuditLog & { timestampDisplay: string };

@Component({
  selector: 'app-audit-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    TranslatePipe,
    ToastModule,
    TagModule,
    DialogModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    ActionSeverityPipe,
    NgClass,
  ],
  templateUrl: './audit-list.component.html',
  styleUrl: './audit-list.component.scss',
})
export class AuditListComponent implements OnInit {
  private readonly service = inject(AuditService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);
  private readonly datePipe = new DatePipe('en-US');

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  /** Precompute the display date — config mode has no date formatter. */
  private toRows(logs: AuditLog[]): AuditRow[] {
    return logs.map((log) => ({
      ...log,
      timestampDisplay:
        this.datePipe.transform(log.timestamp, 'dd-MMM-yyyy') ?? '',
    }));
  }

  // ── Filter state ──────────────────────────────────
  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchUser: '',
    selectedRole: null,
    selectedAction: null,
    selectedEntity: null,
    fromDate: null,
    toDate: null,
  };

  readonly roleOptions: SelectOption[] = [
    {
      label: this.translate.instant('app.label.system.administrator'),
      value: 'System Administrator',
    },
    {
      label: this.translate.instant('app.label.store.manager'),
      value: 'Store Manager',
    },
    {
      label: this.translate.instant('app.label.pharmacist'),
      value: 'Pharmacist',
    },
    {
      label: this.translate.instant('app.label.purchase.officer'),
      value: 'Purchase Officer',
    },
    {
      label: this.translate.instant('app.label.billing.operator'),
      value: 'Billing Operator',
    },
    {
      label: this.translate.instant('app.label.inventory.clerk'),
      value: 'Inventory Clerk',
    },
    {
      label: this.translate.instant('app.label.accountant'),
      value: 'Accountant',
    },
  ];

  readonly actionOptions: SelectOption<AuditActionType>[] = [
    {
      label: this.translate.instant('app.label.create'),
      value: AuditActionType.CREATE,
    },
    {
      label: this.translate.instant('app.label.update'),
      value: AuditActionType.UPDATE,
    },
    {
      label: this.translate.instant('app.label.delete'),
      value: AuditActionType.DELETE,
    },
    {
      label: this.translate.instant('app.label.approve'),
      value: AuditActionType.APPROVE,
    },
  ];

  readonly entityOptions: SelectOption[] = [
    { label: this.translate.instant('app.label.medicine'), value: 'Medicine' },
    {
      label: this.translate.instant('app.title.purchase.order'),
      value: 'Purchase Order',
    },
    {
      label: this.translate.instant('app.label.sales.invoice'),
      value: 'Sales Invoice',
    },
    { label: this.translate.instant('app.label.user'), value: 'User' },
    {
      label: this.translate.instant('app.label.discount.rule'),
      value: 'Discount Rule',
    },
    {
      label: this.translate.instant('app.title.stock.adjustment'),
      value: 'Stock Adjustment',
    },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchUser',
      label: 'app.label.user',
      type: 'text',
      placeholder: 'app.placeholder.user',
    },
    {
      key: 'selectedRole',
      label: 'app.label.role',
      type: 'select',
      placeholder: 'app.placeholder.role',
      options: this.roleOptions,
    },
    {
      key: 'selectedAction',
      label: 'app.label.action',
      type: 'select',
      placeholder: 'app.placeholder.action',
      options: this.actionOptions,
    },
    {
      key: 'selectedEntity',
      label: 'app.label.entity',
      type: 'select',
      placeholder: 'app.placeholder.entity',
      options: this.entityOptions,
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

  readonly logs = signal<AuditRow[]>(this.toRows(this.service.getAll()));

  readonly AUDIT_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'AUDIT_TRAIL_LIST',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      timestampDisplay: 'app.label.timestamp',
      userName: 'app.label.user',
      role: 'app.label.role',
      action: 'app.label.action',
      entity: 'app.label.entity',
      recordId: 'app.label.record.id',
      ipAddress: 'app.label.ip.address',
    },
    avatarKey: 'userName',
    mobileHeader: [
      { key: 'userName', position: 'left' },
      { key: 'role', position: 'left' },
      { key: 'action', position: 'right' },
    ],
    mobileSubHeader: {
      timestampDisplay: 'app.label.timestamp',
      entity: 'app.label.entity',
      recordId: 'app.label.record.id',
      ipAddress: 'app.label.ip.address',
    },
    tagColumns: ['action'],
    actions: [
      {
        buttonId: ActionConstant.VIEW,
        icon: 'pi pi-eye',
        severity: 'info',
        tooltip: this.translate.instant('app.label.view'),
        type: 'BUTTON',
      },
    ],
  };

  handleAction(event: { action: string; row: AuditLog }): void {
    if (event.action === ActionConstant.VIEW) {
      this.viewDetails(event.row);
    }
  }

  // ── Details dialog state ──────────────────────────
  readonly detailsVisible = signal(false);
  readonly selectedLog = signal<AuditLog | null>(null);

  private applyFilters(rows: AuditLog[]): AuditLog[] {
    const user = ((this.filters['searchUser'] as string) || '')
      .trim()
      .toLowerCase();
    const selectedRole =
      (this.filters['selectedRole'] as string | null) ?? null;
    const selectedAction =
      (this.filters['selectedAction'] as AuditActionType | null) ?? null;
    const selectedEntity =
      (this.filters['selectedEntity'] as string | null) ?? null;
    const fromDate = this.filters['fromDate'] as Date | null;
    const toDate = this.filters['toDate'] as Date | null;
    const from = fromDate ? new Date(fromDate).setHours(0, 0, 0, 0) : null;
    const to = toDate ? new Date(toDate).setHours(23, 59, 59, 999) : null;
    return rows.filter((r) => {
      if (user && !r.userName.toLowerCase().includes(user)) return false;
      if (selectedRole && r.role !== selectedRole) return false;
      if (selectedAction && r.action !== selectedAction) return false;
      if (selectedEntity && r.entity !== selectedEntity) return false;
      const time = new Date(r.timestamp).getTime();
      if (from !== null && time < from) return false;
      if (to !== null && time > to) return false;
      return true;
    });
  }

  /** The trail grows with every change, so fetch the latest entries on open. */
  async ngOnInit(): Promise<void> {
    try {
      await this.service.load();
      this.search();
    } catch (err) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.audit'),
        detail: apiError(err),
      });
    }
  }

  search(): void {
    this.logs.set(this.toRows(this.applyFilters(this.service.getAll())));
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.logs.set(this.toRows(this.service.getAll()));
  }

  viewDetails(row: AuditLog): void {
    this.selectedLog.set(row);
    this.detailsVisible.set(true);
  }

  trackById(_: number, row: AuditLog): number {
    return row.id;
  }


}
