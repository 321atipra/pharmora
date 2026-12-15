import { inject, Injectable, signal } from '@angular/core';
import {
  MovementType,
  StockLedgerEntry,
  StockLevelName,
  StockSummary,
} from '../interface/inventory.interface';
import { ApiService, str } from './api.service';
import type { Loadable } from './data-sync.service';

/** Movement as GET /api/stock/movements returns it. */
interface MovementDto {
  id: number;
  date: string;
  medicineId: number;
  medicineName: string;
  batchId: number;
  batchNo: string;
  movementType: string;
  refNo: string;
  inQty: number;
  outQty: number;
  balance: number;
  unitsPerPack: number;
  saleUnit: string;
  packType: string;
  qtyLabel: string;
  value: number;
  note: string | null;
}

/** Row of GET /api/stock/summary. */
interface StockSummaryDto {
  medicineId: number;
  code: string;
  medicineName: string;
  categoryName: string;
  rackLocation: string | null;
  availableQty: number;
  availablePacks: number;
  unitsPerPack: number;
  saleUnit: string;
  packType: string;
  qtyLabel: string;
  reorderLevel: number;
  batchCount: number;
  nearestExpiry: string | null;
  stockValue: number;
  stockLevel: StockLevelName;
}

const toEntry = (m: MovementDto): StockLedgerEntry => ({
  id: m.id,
  date: m.date,
  medicineId: m.medicineId,
  medicineName: m.medicineName,
  batchId: m.batchId,
  batchNo: m.batchNo,
  movementType: m.movementType as MovementType,
  refNo: m.refNo,
  inQty: m.inQty,
  outQty: m.outQty,
  balance: m.balance,
  unitsPerPack: m.unitsPerPack || 1,
  saleUnit: m.saleUnit,
  packType: m.packType,
  qtyLabel: m.qtyLabel,
  value: m.value,
  note: m.note ?? undefined,
});

const toSummary = (s: StockSummaryDto): StockSummary => ({
  medicineId: s.medicineId,
  code: s.code,
  medicineName: s.medicineName,
  categoryName: s.categoryName,
  rackLocation: str(s.rackLocation),
  availableQty: s.availableQty,
  availablePacks: s.availablePacks,
  unitsPerPack: s.unitsPerPack || 1,
  saleUnit: s.saleUnit,
  packType: s.packType,
  qtyLabel: s.qtyLabel,
  reorderLevel: s.reorderLevel,
  batchCount: s.batchCount,
  nearestExpiry: str(s.nearestExpiry),
  stockValue: s.stockValue,
  stockLevel: s.stockLevel,
});

/**
 * Stock position per medicine and the immutable stock ledger (BR-INV-02),
 * both worked out by the server and cached here for synchronous reads.
 */
@Injectable({ providedIn: 'root' })
export class InventoryService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _ledger = signal<StockLedgerEntry[]>([]);
  private readonly _summary = signal<StockSummary[]>([]);
  readonly ledger = this._ledger.asReadonly();
  readonly summary = this._summary.asReadonly();

  async load(): Promise<void> {
    const [movements, summary] = await Promise.all([
      this.api.get<MovementDto[]>('stock/movements'),
      this.api.get<StockSummaryDto[]>('stock/summary'),
    ]);
    this._ledger.set(movements.map(toEntry));
    this._summary.set(summary.map(toSummary));
  }

  /** All movements, with the running batch balance from the server. */
  getLedger(): StockLedgerEntry[] {
    return this._ledger();
  }

  getLedgerByMedicine(medicineId: number): StockLedgerEntry[] {
    return this._ledger().filter((e) => e.medicineId === medicineId);
  }

  /** Stock position per medicine (available units / packs, stock level, value). */
  getSummary(): StockSummary[] {
    return this._summary();
  }

  getSummaryByMedicine(medicineId: number): StockSummary | undefined {
    return this._summary().find((s) => s.medicineId === medicineId);
  }

  /** Stock changes are made by the server; kept so older callers still compile. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  addMovement(_entry: Omit<StockLedgerEntry, 'id' | 'balance'>): void {
    // stock changes are made by the server
  }

  // ── Valuation summary cards (SCR-INV-001) ───────────────
  /** BR-INV-05 — stock value at purchase cost across live batches. */
  totalStockValue(): number {
    return this._summary().reduce((sum, s) => sum + s.stockValue, 0);
  }
}
