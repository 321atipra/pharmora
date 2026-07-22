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
import { ButtonModule } from 'primeng/button';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';
import { StatCard } from '@/core/interface/common-stat-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { InventoryService } from '@/core/service/inventory.service';
import { MedicineService } from '@/core/service/medicine.service';
import {
  MovementType,
  StockLedgerEntry,
} from '@/core/interface/inventory.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StockMovementType } from '@/core/constrains/inventory.constant';
import { LayoutService } from '@/layout/service/layout.service';

/** Ledger entry plus a preformatted movement-date string for display. */
type StockLedgerRow = StockLedgerEntry & { dateDisplay: string };

@Component({
  selector: 'app-stock-ledger',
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
    CommonStatsComponent,
    NgClass,
  ],
  templateUrl: './stock-ledger.component.html',
  styleUrl: './stock-ledger.component.scss',
})
export class StockLedgerComponent {
  private readonly service = inject(InventoryService);
  private readonly medicineService = inject(MedicineService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);
  private readonly datePipe = new DatePipe('en-US');

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly medicineOptions: SelectOption<number>[] = this.medicineService
    .getAll()
    .map((m) => ({ label: `${m.brandName} (${m.genericName})`, value: m.id }));

  readonly movementOptions: SelectOption<MovementType>[] = [
    { label: 'Opening', value: StockMovementType.OPENING },
    { label: 'Purchase', value: StockMovementType.PURCHASE },
    { label: 'Sale', value: StockMovementType.SALE },
    { label: 'Sales Return', value: StockMovementType.SALES_RETURN },
    { label: 'Purchase Return', value: StockMovementType.PURCHASE_RETURN },
    { label: 'Adjustment', value: StockMovementType.ADJUSTMENT },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    selectedMedicine: null,
    selectedMovement: null,
    fromDate: null,
    toDate: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'selectedMedicine',
      label: 'app.label.medicine',
      type: 'select',
      placeholder: 'app.placeholder.medicine',
      options: this.medicineOptions,
      filter: true,
      colClass: 'col-12 md:col-3',
    },
    {
      key: 'selectedMovement',
      label: 'app.label.movement.type',
      type: 'select',
      placeholder: 'app.placeholder.movement.type',
      options: this.movementOptions,
      colClass: 'col-12 md:col-3',
    },
    {
      key: 'fromDate',
      label: 'app.label.from.date',
      type: 'date',
      placeholder: 'app.placeholder.from.date',
      colClass: 'col-12 md:col-3',
    },
    {
      key: 'toDate',
      label: 'app.label.to.date',
      type: 'date',
      placeholder: 'app.placeholder.to.date',
      colClass: 'col-12 md:col-3',
    },
  ];

  readonly entries = signal<StockLedgerRow[]>(
    this.toRows(this.service.getLedger()),
  );

  readonly LEDGER_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'STOCK_LEDGER_LIST',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      dateDisplay: 'app.label.date',
      medicineName: 'app.label.medicine',
      batchNo: 'app.label.batch',
      movementType: 'app.label.movement.type',
      refNo: 'app.label.reference.no',
      inQty: 'app.label.in.qty',
      outQty: 'app.label.out.qty',
      balance: 'app.label.running.balance',
      value: 'app.label.value',
    },
    avatarKey: 'medicineName',
    mobileHeader: [
      { key: 'medicineName', position: 'left' },
      { key: 'batchNo', position: 'left' },
      { key: 'movementType', position: 'right' },
    ],
    mobileSubHeader: {
      dateDisplay: 'app.label.date',
      refNo: 'app.label.reference.no',
      inQty: 'app.label.in.qty',
      outQty: 'app.label.out.qty',
      balance: 'app.label.running.balance',
      value: 'app.label.value',
    },
    tagColumns: ['movementType'],
    formattedColumns: { currency: ['value'] },
  };

  /** Attach a preformatted movement-date string (config mode has no date formatter). */
  private toRows(list: StockLedgerEntry[]): StockLedgerRow[] {
    return list.map((e) => ({
      ...e,
      dateDisplay: this.datePipe.transform(e.date, 'dd-MMM-yyyy') ?? '',
    }));
  }

  // Valuation summary cards (unfiltered snapshot).
  readonly totalStockValue = this.service.totalStockValue();
  readonly totalSkus = this.service.totalSkus();
  readonly lowStockCount = this.service.lowStockCount();
  readonly outOfStockCount = this.service.outOfStockCount();

  readonly stats = computed<StatCard[]>(() => [
    {
      label: 'app.label.total.stock.value',
      value: this.totalStockValue,
      icon: 'pi pi-wallet',
      variant: 'primary',
      currency: true,
    },
    {
      label: 'app.label.total.skus',
      value: this.totalSkus,
      icon: 'pi pi-box',
      variant: 'info',
    },
    {
      label: 'app.label.low.stock',
      value: this.lowStockCount,
      icon: 'pi pi-exclamation-triangle',
      variant: 'accent',
    },
    {
      label: 'app.label.out.of.stock.count',
      value: this.outOfStockCount,
      icon: 'pi pi-times-circle',
      variant: 'danger',
    },
  ]);

  private applyFilters(rows: StockLedgerRow[]): StockLedgerRow[] {
    const selectedMedicine = this.filters['selectedMedicine'] as number | null;
    const selectedMovement = this.filters[
      'selectedMovement'
    ] as MovementType | null;
    const fromDate = this.filters['fromDate'] as Date | null;
    const toDate = this.filters['toDate'] as Date | null;
    const from = fromDate ? new Date(fromDate).setHours(0, 0, 0, 0) : null;
    const to = toDate ? new Date(toDate).setHours(23, 59, 59, 999) : null;
    return rows.filter((e) => {
      if (selectedMedicine && e.medicineId !== selectedMedicine) return false;
      if (selectedMovement && e.movementType !== selectedMovement) return false;
      const time = new Date(e.date).getTime();
      if (from !== null && time < from) return false;
      if (to !== null && time > to) return false;
      return true;
    });
  }

  search(): void {
    this.entries.set(this.applyFilters(this.toRows(this.service.getLedger())));
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.entries.set(this.toRows(this.service.getLedger()));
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
