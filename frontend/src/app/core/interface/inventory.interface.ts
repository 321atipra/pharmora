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

export type AdjustmentType = 'Increase' | 'Decrease';

export type AdjustmentReason =
  'Damage' | 'Theft' | 'Count Correction' | 'Expiry Write-off' | 'Sample';

export type AdjustmentStatus = 'Pending Approval' | 'Approved' | 'Rejected';

export interface StockAdjustment {
  id: number;
  adjNumber: string;
  date: string;
  medicineId: number;
  medicineName: string;
  batchNo: string;
  type: AdjustmentType;
  qty: number;
  reason: AdjustmentReason;
  remarks: string;
  status: AdjustmentStatus;
  requestedBy: string;
  approvedBy: string;
}

export type CreateStockAdjustmentRequest = Omit<
  StockAdjustment,
  'id' | 'adjNumber' | 'status' | 'approvedBy' | 'date'
>;

/** One reconciliation line of a physical stock count (REQ-INV-04). */
export interface PhysicalCountLine {
  medicineId: number;
  medicineName: string;
  batchNo: string;
  systemQty: number;
  physicalQty: number;
  /** Computed = physicalQty - systemQty. */
  variance: number;
}
