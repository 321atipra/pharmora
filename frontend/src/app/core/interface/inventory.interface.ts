export type MovementType =
  | 'Opening'
  | 'Purchase'
  | 'Sale'
  | 'Sales Return'
  | 'Purchase Return'
  | 'Adjustment'
  | 'Write Off';

/** One immutable stock-ledger movement (BR-INV-02). `balance` is computed. */
export interface StockLedgerEntry {
  id: number;
  date: string;
  medicineId: number;
  medicineName: string;
  batchId?: number;
  batchNo: string;
  movementType: MovementType;
  refNo: string;
  /** Loose units in. */
  inQty: number;
  /** Loose units out. */
  outQty: number;
  /** Running batch balance (loose units) after this movement — from the server. */
  balance: number;
  unitsPerPack: number;
  saleUnit: string;
  packType: string;
  /** The balance formatted, e.g. "3 Strip + 5 Tablets". */
  qtyLabel: string;
  /** Movement value in INR (qty x cost). */
  value: number;
  note?: string;
}

export type StockLevelName = 'In Stock' | 'Low Stock' | 'Out of Stock';

/** One medicine's stock position as the server works it out (GET /api/stock/summary). */
export interface StockSummary {
  medicineId: number;
  code: string;
  medicineName: string;
  categoryName: string;
  rackLocation: string;
  /** Sellable loose units: active, not expired. */
  availableQty: number;
  /** Sellable stock in packs (compared with reorderLevel, which is in packs). */
  availablePacks: number;
  unitsPerPack: number;
  saleUnit: string;
  packType: string;
  /** availableQty formatted, e.g. "3 Strip + 5 Tablets". */
  qtyLabel: string;
  /** In packs. */
  reorderLevel: number;
  batchCount: number;
  /** yyyy-MM-dd, '' when nothing is sellable. */
  nearestExpiry: string;
  stockValue: number;
  stockLevel: StockLevelName;
}
