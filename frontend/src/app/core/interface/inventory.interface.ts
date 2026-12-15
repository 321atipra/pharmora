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
  inQty: number;
  outQty: number;
  /** Running batch balance after this movement — computed by the service. */
  balance: number;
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
  /** Sellable packs: active, not expired. */
  availableQty: number;
  reorderLevel: number;
  batchCount: number;
  /** yyyy-MM-dd, '' when nothing is sellable. */
  nearestExpiry: string;
  stockValue: number;
  stockLevel: StockLevelName;
}
