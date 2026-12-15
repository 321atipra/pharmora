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
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { StatCard } from '@/core/interface/common-stat-config';
import { SelectOption } from '@/core/interface/select-option.interface';
import { Batch } from '@/core/interface/batch.interface';
import { Medicine } from '@/core/interface/medicine.interface';
import { BatchService } from '@/core/service/batch.service';
import { InventoryService } from '@/core/service/inventory.service';
import { StockSummary } from '@/core/interface/inventory.interface';
import { MedicineService } from '@/core/service/medicine.service';
import { LayoutService } from '@/layout/service/layout.service';

/** Stock level of a medicine, compared with its reorder level. */
export enum StockLevel {
  IN_STOCK = 'In Stock',
  LOW_STOCK = 'Low Stock',
  OUT_OF_STOCK = 'Out of Stock',
}

/** One batch inside the row expansion. */
interface BatchRow {
  id: number;
  batchNo: string;
  packDisplay: string;
  expiryDisplay: string;
  /** Loose units. */
  qtyOnHand: number;
  /** e.g. "3 Strip + 5 Tablets". */
  qtyLabel: string;
  mrp: number;
  costPrice: number;
  rackDisplay: string;
  status: string;
}

/** One medicine row: what is available to sell right now. */
interface StockRow {
  id: number;
  name: string;
  genericName: string;
  category: string;
  packDisplay: string;
  /** Loose units in sellable batches (Active / Near Expiry). */
  availableQty: number;
  /** availableQty formatted, e.g. "3 Strip + 5 Tablets". */
  qtyLabel: string;
  /** Sellable stock in packs — compared with the reorder level (packs). */
  availablePacks: number;
  batchCount: number;
  nearestExpiry: string;
  stockValue: number;
  reorderLevel: number;
  status: StockLevel;
  batchRows: BatchRow[];
}

/** Batches that can be sold — the same rule billing uses. */
const isSellable = (b: Batch): boolean =>
  (b.status === 'Active' || b.status === 'Near Expiry') && b.qtyOnHand > 0;

@Component({
  selector: 'app-stock-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonStatsComponent,
    NgClass,
  ],
  templateUrl: './stock-list.component.html',
  styleUrl: './stock-list.component.scss',
})
export class StockListComponent {
  private readonly batchService = inject(BatchService);
  private readonly inventoryService = inject(InventoryService);
  private readonly medicineService = inject(MedicineService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);
  private readonly datePipe = new DatePipe('en-US');

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly STOCK_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'stock-list',
    dataKey: 'id',
    hasAccordian: true,
    desktopColumns: {
      name: 'app.label.medicine',
      genericName: 'app.label.generic.name',
      category: 'app.label.category',
      packDisplay: 'app.label.pack.size',
      qtyLabel: 'app.label.available',
      availablePacks: 'app.label.available.packs',
      reorderLevel: 'app.label.reorder.level',
      batchCount: 'app.label.batches',
      nearestExpiry: 'app.label.nearest.expiry',
      stockValue: 'app.label.stock.value',
      status: 'app.label.status',
    },
    tagColumns: ['status'],
    formattedColumns: { currency: ['stockValue'] },
    avatarKey: 'name',
    mobileHeader: [
      { key: 'name', position: 'left' },
      { key: 'qtyLabel', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      genericName: 'app.label.generic.name',
      packDisplay: 'app.label.pack.size',
      availablePacks: 'app.label.available.packs',
      reorderLevel: 'app.label.reorder.level',
      batchCount: 'app.label.batches',
      nearestExpiry: 'app.label.nearest.expiry',
      stockValue: 'app.label.stock.value',
    },
  };

  readonly BATCH_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'stock-batch-list',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      batchNo: 'app.label.batch.no',
      packDisplay: 'app.label.pack.size',
      expiryDisplay: 'app.label.expiry.date',
      qtyLabel: 'app.label.qty.on.hand',
      mrp: 'app.label.mrp',
      costPrice: 'app.label.cost.price',
      rackDisplay: 'app.label.rack.shelf',
      status: 'app.label.status',
    },
    tagColumns: ['status'],
    formattedColumns: { currency: ['mrp', 'costPrice'] },
    avatarKey: 'batchNo',
    mobileHeader: [
      { key: 'batchNo', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      expiryDisplay: 'app.label.expiry.date',
      qtyLabel: 'app.label.qty.on.hand',
      mrp: 'app.label.mrp',
    },
  };

  /** All rows, rebuilt from the latest medicines + batches. */
  private readonly allRows = computed<StockRow[]>(() =>
    this.buildRows(
      this.medicineService.getAll(),
      this.batchService.getAll(),
      this.inventoryService.getSummary(),
    ),
  );

  readonly categoryOptions: SelectOption[] = [
    ...new Set(this.allRows().map((r) => r.category).filter(Boolean)),
  ]
    .sort((a, b) => a.localeCompare(b))
    .map((c) => ({ label: c, value: c }));

  readonly levelOptions: SelectOption[] = [
    { label: StockLevel.IN_STOCK, value: StockLevel.IN_STOCK },
    { label: StockLevel.LOW_STOCK, value: StockLevel.LOW_STOCK },
    { label: StockLevel.OUT_OF_STOCK, value: StockLevel.OUT_OF_STOCK },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchName: '',
    selectedCategory: null,
    selectedLevel: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.medicine.name',
      type: 'text',
      placeholder: 'app.placeholder.medicine.name',
    },
    {
      key: 'selectedCategory',
      label: 'app.label.category',
      type: 'select',
      placeholder: 'app.placeholder.category',
      options: this.categoryOptions,
    },
    {
      key: 'selectedLevel',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.levelOptions,
    },
  ];

  readonly rows = signal<StockRow[]>(this.allRows());

  readonly stats = computed<StatCard[]>(() => {
    const rows = this.allRows();
    const count = (level: StockLevel) =>
      rows.filter((r) => r.status === level).length;
    return [
      {
        label: 'app.label.total.stock.value',
        value: rows.reduce((sum, r) => sum + r.stockValue, 0),
        icon: 'pi pi-wallet',
        variant: 'primary',
        currency: true,
      },
      {
        label: 'app.label.in.stock',
        value: count(StockLevel.IN_STOCK),
        icon: 'pi pi-check-circle',
        variant: 'success',
      },
      {
        label: 'app.label.low.stock',
        value: count(StockLevel.LOW_STOCK),
        icon: 'pi pi-exclamation-triangle',
        variant: 'warning',
      },
      {
        label: 'app.label.out.of.stock',
        value: count(StockLevel.OUT_OF_STOCK),
        icon: 'pi pi-times-circle',
        variant: 'danger',
      },
    ];
  });

  private buildRows(
    medicines: Medicine[],
    batches: Batch[],
    summary: StockSummary[],
  ): StockRow[] {
    const byMedicine = new Map(summary.map((s) => [s.medicineId, s]));
    return medicines
      .filter((m) => m.status === 'Active')
      .map((m) => {
        // quantities, value and stock level are worked out by the server
        const stock = byMedicine.get(m.id);
        const own = batches.filter((b) => b.medicineId === m.id && b.qtyOnHand > 0);
        const sellable = own.filter(isSellable);
        const availableQty = stock?.availableQty ?? 0;
        const packs = [
          ...new Set(sellable.map((b) => b.packLabel).filter(Boolean)),
        ];
        return {
          id: m.id,
          name: [m.brandName, m.strength].filter(Boolean).join(' '),
          genericName: m.genericName,
          category: m.category,
          packDisplay: packs.join(', ') || '—',
          availableQty,
          qtyLabel: availableQty > 0 ? stock?.qtyLabel ?? String(availableQty) : '0',
          availablePacks: stock?.availablePacks ?? 0,
          batchCount: stock?.batchCount ?? 0,
          nearestExpiry: stock?.nearestExpiry
            ? this.formatDate(stock.nearestExpiry)
            : '—',
          stockValue: stock?.stockValue ?? 0,
          reorderLevel: stock?.reorderLevel ?? m.reorderLevel,
          status: (stock?.stockLevel as StockLevel | undefined) ?? StockLevel.OUT_OF_STOCK,
          batchRows: own.map((b) => ({
            id: b.id,
            batchNo: b.batchNo,
            packDisplay: b.packLabel || '—',
            expiryDisplay: this.formatDate(b.expiryDate),
            qtyOnHand: b.qtyOnHand,
            qtyLabel: b.qtyLabel,
            mrp: b.mrp,
            costPrice: b.costPrice,
            rackDisplay: b.rack || m.rackLocation || '—',
            status: b.status,
          })),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  private formatDate(iso: string): string {
    return this.datePipe.transform(iso, 'dd-MMM-yyyy') ?? '';
  }

  private applyFilters(rows: StockRow[]): StockRow[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const category = (this.filters['selectedCategory'] as string | null) ?? null;
    const level = (this.filters['selectedLevel'] as string | null) ?? null;
    return rows.filter((r) => {
      if (
        name &&
        !r.name.toLowerCase().includes(name) &&
        !r.genericName.toLowerCase().includes(name)
      )
        return false;
      if (category && r.category !== category) return false;
      if (level && r.status !== level) return false;
      return true;
    });
  }

  search(): void {
    this.rows.set(this.applyFilters(this.allRows()));
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.rows.set(this.allRows());
  }

}
