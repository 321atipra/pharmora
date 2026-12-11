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
import { FilterField } from '@/core/interface/common-filter-config';
import {
  CommonTableConfig,
  TableAction,
} from '@/core/interface/common-table-config';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { BatchService, NEAR_EXPIRY_DAYS } from '@/core/service/batch.service';
import { Batch, BatchStatus } from '@/core/interface/batch.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { BatchStatusEnum } from '@/core/constrains/batch.constant';
import { LayoutService } from '@/layout/service/layout.service';

type ExpiryBucket = 'Near Expiry' | 'Expired' | 'Blocked';

/** Batch row plus the stock value and per-row actions the common table renders. */
type ExpiryRow = Batch & {
  value: number;
  expiryDateDisplay: string;
  actions: TableAction[];
};

@Component({
  selector: 'app-expiry-list',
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
  templateUrl: './expiry-list.component.html',
  styleUrl: './expiry-list.component.scss',
})
export class ExpiryListComponent {
  private readonly service = inject(BatchService);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);
  private readonly datePipe = new DatePipe('en-US');

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly nearExpiryDays = NEAR_EXPIRY_DAYS;

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = { selectedBucket: null };

  readonly bucketOptions: SelectOption<ExpiryBucket>[] = [
    { label: 'Near Expiry', value: BatchStatusEnum.NEAR_EXPIRY },
    { label: 'Expired', value: BatchStatusEnum.EXPIRED },
    { label: 'Blocked', value: BatchStatusEnum.BLOCKED },
  ];

  readonly exportButtons = [ExportAction.EXCEL, ExportAction.PDF];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'selectedBucket',
      label: 'app.label.expiry.status',
      type: 'select',
      placeholder: 'app.placeholder.expiry.status',
      options: this.bucketOptions,
    },
  ];

  readonly rows = signal<ExpiryRow[]>(this.buildRows());

  readonly EXPIRY_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'EXPIRY_REGISTER_LIST',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      medicineName: 'app.label.medicine',
      batchNo: 'app.label.batch.no',
      expiryDateDisplay: 'app.label.expiry.date',
      qtyOnHand: 'app.label.quantity',
      value: 'app.label.value',
      status: 'app.label.status',
    },
    avatarKey: 'medicineName',
    mobileHeader: [
      { key: 'medicineName', position: 'left' },
      { key: 'batchNo', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      expiryDateDisplay: 'app.label.expiry.date',
      qtyOnHand: 'app.label.quantity',
      value: 'app.label.value',
    },
    tagColumns: ['status'],
    formattedColumns: { currency: ['value'] },
  };

  /** Actionable stock only — near-expiry, expired or blocked batches. */
  private actionable(): Batch[] {
    return this.service
      .getAll()
      .filter(
        (b) =>
          b.status === BatchStatusEnum.NEAR_EXPIRY ||
          b.status === BatchStatusEnum.EXPIRED ||
          b.status === BatchStatusEnum.BLOCKED,
      );
  }

  private buildRows(): ExpiryRow[] {
    const all = this.actionable();
    const bucket = this.filters['selectedBucket'] as ExpiryBucket | null;
    const filtered = bucket ? all.filter((b) => b.status === bucket) : all;
    return filtered.map((b) => this.toRow(b));
  }

  /** Block is offered only while a batch is not already blocked. */
  private toRow(b: Batch): ExpiryRow {
    const actions: TableAction[] = [];
    if (b.status !== BatchStatusEnum.BLOCKED) {
      actions.push({
        buttonId: 'BLOCK',
        icon: 'pi pi-ban',
        severity: 'warn',
        tooltip: this.translate.instant('app.label.block'),
        type: 'BUTTON',
      });
    }
    actions.push({
      buttonId: 'RETURN',
      icon: 'pi pi-replay',
      severity: 'info',
      tooltip: this.translate.instant('app.label.return.supplier'),
      type: 'BUTTON',
    });
    actions.push({
      buttonId: 'WRITE_OFF',
      icon: 'pi pi-trash',
      severity: 'danger',
      tooltip: this.translate.instant('app.label.write.off'),
      type: 'BUTTON',
    });
    return {
      ...b,
      value: b.qtyOnHand * b.costPrice,
      expiryDateDisplay:
        this.datePipe.transform(b.expiryDate, 'dd-MMM-yyyy') ?? '',
      actions,
    };
  }

  handleAction(event: { action: string; row: Batch }): void {
    switch (event.action) {
      case 'BLOCK':
        this.confirmBlock(event.row);
        break;
      case 'RETURN':
        this.initiateReturn(event.row);
        break;
      case 'WRITE_OFF':
        this.confirmWriteOff(event.row);
        break;
    }
  }

  private refresh(): void {
    this.rows.set(this.buildRows());
  }

  search(): void {
    this.refresh();
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.refresh();
  }

  // ── Summary cards ─────────────────────────────────────
  private valueOf(status: BatchStatus): number {
    return this.service
      .getAll()
      .filter((b) => b.status === status)
      .reduce((sum, b) => sum + b.qtyOnHand * b.costPrice, 0);
  }

  readonly nearExpiryValue = computed(() =>
    this.valueOf(BatchStatusEnum.NEAR_EXPIRY),
  );

  readonly expiredValue = computed(() => this.valueOf(BatchStatusEnum.EXPIRED));

  readonly nearExpiryCount = computed(
    () =>
      this.service
        .getAll()
        .filter((b) => b.status === BatchStatusEnum.NEAR_EXPIRY).length,
  );

  readonly expiredCount = computed(
    () =>
      this.service.getAll().filter((b) => b.status === BatchStatusEnum.EXPIRED)
        .length,
  );

  readonly stats = computed<StatCard[]>(() => [
    {
      label: 'app.label.near.expiry.value',
      value: this.nearExpiryValue(),
      icon: 'pi pi-clock',
      variant: 'accent',
      currency: true,
    },
    {
      label: 'app.label.expired.value',
      value: this.expiredValue(),
      icon: 'pi pi-ban',
      variant: 'danger',
      currency: true,
    },
    {
      label: 'app.label.near.expiry.count',
      value: this.nearExpiryCount(),
      icon: 'pi pi-clock',
      variant: 'accent',
    },
    {
      label: 'app.label.expired.count',
      value: this.expiredCount(),
      icon: 'pi pi-times-circle',
      variant: 'premium',
    },
  ]);

  // ── Actions ───────────────────────────────────────────
  confirmBlock(row: Batch): void {
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog orange',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
          message: this.translate.instant('app.error.block.confirm'),
          submitButton: this.translate.instant('app.label.block'),
          submitIcon: 'pi pi-ban',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.block(row),
    );
  }

  private block(row: Batch): void {
    this.service.block(
      row.id,
      this.translate.instant('app.label.expiry.hold.reason'),
    );
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.expiry.management'),
      detail: this.translate.instant('app.label.batch.blocked', {
        batch: row.batchNo,
      }),
    });
  }

  initiateReturn(row: Batch): void {
    // Prototype — no backend Purchase Return draft is created.
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.title.expiry.management'),
      detail: this.translate.instant('app.label.return.initiated', {
        batch: row.batchNo,
      }),
    });
  }

  confirmWriteOff(row: Batch): void {
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog danger',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
          message: this.translate.instant('app.error.write.off.confirm'),
          submitButton: this.translate.instant('app.label.write.off'),
          submitIcon: 'pi pi-trash',
          image: 'assets/images/delete.svg',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.writeOff(row),
    );
  }

  private writeOff(row: Batch): void {
    this.service.writeOff(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.expiry.management'),
      detail: this.translate.instant('app.label.batch.written.off', {
        batch: row.batchNo,
      }),
    });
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
