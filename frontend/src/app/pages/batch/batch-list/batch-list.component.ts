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
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { StatCard } from '@/core/interface/common-stat-config';
import { BatchService } from '@/core/service/batch.service';
import { Batch, BatchStatus } from '@/core/interface/batch.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { BatchStatusEnum } from '@/core/constrains/batch.constant';
import { LayoutService } from '@/layout/service/layout.service';

/** Batch row with precomputed display dates (dd-MMM-yyyy). */
type BatchRow = Batch & {
  mfgDateDisplay: string;
  expiryDateDisplay: string;
  packDisplay: string;
  sellingPriceDisplay: number;
  rackDisplay: string;
};

@Component({
  selector: 'app-batch-list',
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
  templateUrl: './batch-list.component.html',
  styleUrl: './batch-list.component.scss',
})
export class BatchListComponent {
  private readonly service = inject(BatchService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly BATCH_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'batch-list-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      medicineName: 'app.label.medicine',
      packDisplay: 'app.label.pack.size',
      batchNo: 'app.label.batch.no',
      mfgDateDisplay: 'app.label.mfg.date',
      expiryDateDisplay: 'app.label.expiry.date',
      mrp: 'app.label.mrp',
      sellingPriceDisplay: 'app.label.selling.price',
      costPrice: 'app.label.cost.price',
      qtyOnHand: 'app.label.qty.on.hand',
      rackDisplay: 'app.label.rack.shelf',
      supplierName: 'app.label.supplier',
      status: 'app.label.status',
    },
    tagColumns: ['status'],
    formattedColumns: { currency: ['mrp', 'sellingPriceDisplay', 'costPrice'] },
    avatarKey: 'batchNo',
    mobileHeader: [
      { key: 'batchNo', position: 'left' },
      { key: 'medicineName', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      packDisplay: 'app.label.pack.size',
      mfgDateDisplay: 'app.label.mfg.date',
      expiryDateDisplay: 'app.label.expiry.date',
      mrp: 'app.label.mrp',
      costPrice: 'app.label.cost.price',
      qtyOnHand: 'app.label.qty.on.hand',
      supplierName: 'app.label.supplier',
    },
  };

  private readonly datePipe = new DatePipe('en-US');

  readonly medicineOptions: SelectOption<number>[] =
    this.buildMedicineOptions();
  readonly statusOptions: SelectOption<BatchStatus>[] = [
    { label: 'Active', value: BatchStatusEnum.ACTIVE },
    { label: 'Near Expiry', value: BatchStatusEnum.NEAR_EXPIRY },
    { label: 'Expired', value: BatchStatusEnum.EXPIRED },
    { label: 'Blocked', value: BatchStatusEnum.BLOCKED },
    { label: 'Written Off', value: BatchStatusEnum.WRITTEN_OFF },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchBatch: '',
    selectedMedicine: null,
    selectedStatus: null,
    fromDate: null,
    toDate: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchBatch',
      label: 'app.label.batch.no',
      type: 'text',
      placeholder: 'app.placeholder.batch.no',
    },
    {
      key: 'selectedMedicine',
      label: 'app.label.medicine',
      type: 'select',
      placeholder: 'app.placeholder.medicine',
      options: this.medicineOptions,
      filter: true,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
    {
      key: 'fromDate',
      label: 'app.label.expiry.from',
      type: 'date',
      placeholder: 'app.placeholder.from.date',
    },
    {
      key: 'toDate',
      label: 'app.label.expiry.to',
      type: 'date',
      placeholder: 'app.placeholder.to.date',
    },
  ];

  readonly batches = signal<BatchRow[]>(this.toRows(this.service.getAll()));

  private toRows(rows: Batch[]): BatchRow[] {
    return rows.map((b) => ({
      ...b,
      mfgDateDisplay: this.datePipe.transform(b.mfgDate, 'dd-MMM-yyyy') ?? '',
      packDisplay: b.packLabel || '—',
      sellingPriceDisplay: b.sellingPrice ?? b.mrp,
      rackDisplay: b.rack || '—',
      expiryDateDisplay:
        this.datePipe.transform(b.expiryDate, 'dd-MMM-yyyy') ?? '',
    }));
  }

  private buildMedicineOptions(): SelectOption<number>[] {
    const seen = new Map<number, string>();
    for (const b of this.service.getAll()) {
      if (!seen.has(b.medicineId)) seen.set(b.medicineId, b.medicineName);
    }
    return Array.from(seen.entries())
      .map(([value, label]) => ({ label, value }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  // ── Summary cards ─────────────────────────────────────
  readonly totalBatches = computed(() => this.service.getAll().length);

  readonly totalStockValue = computed(() =>
    this.service
      .getAll()
      .reduce((sum, b) => sum + b.qtyOnHand * b.costPrice, 0),
  );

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
      label: 'app.label.total.batches',
      value: this.totalBatches(),
      icon: 'pi pi-clone',
      variant: 'info',
    },
    {
      label: 'app.label.total.stock.value',
      value: this.totalStockValue(),
      icon: 'pi pi-wallet',
      variant: 'primary',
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
      icon: 'pi pi-ban',
      variant: 'danger',
    },
  ]);

  private applyFilters(rows: Batch[]): Batch[] {
    const term = ((this.filters['searchBatch'] as string) || '')
      .trim()
      .toLowerCase();
    const selectedMedicine =
      (this.filters['selectedMedicine'] as number | null) ?? null;
    const selectedStatus =
      (this.filters['selectedStatus'] as BatchStatus | null) ?? null;
    const fromDate = this.filters['fromDate'] as Date | null;
    const toDate = this.filters['toDate'] as Date | null;
    const from = fromDate ? new Date(fromDate).setHours(0, 0, 0, 0) : null;
    const to = toDate ? new Date(toDate).setHours(23, 59, 59, 999) : null;
    return rows.filter((b) => {
      if (term && !b.batchNo.toLowerCase().includes(term)) return false;
      if (selectedMedicine && b.medicineId !== selectedMedicine) return false;
      if (selectedStatus && b.status !== selectedStatus) return false;
      const exp = new Date(b.expiryDate).getTime();
      if (from !== null && exp < from) return false;
      if (to !== null && exp > to) return false;
      return true;
    });
  }

  search(): void {
    this.batches.set(this.toRows(this.applyFilters(this.service.getAll())));
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.batches.set(this.toRows(this.service.getAll()));
  }

  trackById(_: number, row: Batch): number {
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
