export type BatchStatus =
  'Active' | 'Near Expiry' | 'Expired' | 'Blocked' | 'Written Off';

export interface Batch {
  id: number;
  medicineId: number;
  medicineName: string;
  batchNo: string;
  mfgDate: string;
  expiryDate: string;
  mrp: number;
  costPrice: number;
  qtyOnHand: number;
  supplierName: string;
  /** Originating GRN — batch traceability (BR-BAT-02 / REQ-BAT-07). */
  grnNumber: string;
  status: BatchStatus;
  /** Reason captured when a batch is manually blocked (REQ-BAT-04). */
  blockReason?: string;
}
