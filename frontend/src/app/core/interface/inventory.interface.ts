export type MovementType =
  | 'Opening'
  | 'Purchase'
  | 'Sale'
  | 'Sales Return'
  | 'Purchase Return'
  | 'Adjustment';

/** One immutable stock-ledger movement (BR-INV-02). `balance` is computed. */
export interface StockLedgerEntry {
  id: number;
  date: string;
  medicineId: number;
  medicineName: string;
  batchNo: string;
  movementType: MovementType;
  refNo: string;
  inQty: number;
  outQty: number;
  /** Running batch balance after this movement — computed by the service. */
  balance: number;
  /** Movement value in INR (qty x cost). */
  value: number;
}
