export type BatchStatus =
  'Active' | 'Near Expiry' | 'Expired' | 'Blocked' | 'Written Off';

/** What a posted Stock-In adds for one batch allocation. */
export interface ReceiveBatchRequest {
  medicineId: number;
  medicineName: string;
  packUnitId: number;
  packLabel: string;
  batchNo: string;
  mfgDate: string;
  expiryDate: string;
  mrp: number;
  sellingPrice: number;
  costPrice: number;
  qty: number;
  supplierName: string;
  grnNumber: string;
  barcode?: string;
  rack?: string;
}

export interface Batch {
  id: number;
  medicineId: number;
  medicineName: string;
  /** Pack received (Pack Size master id) — a batch is kept per medicine + pack (BRD 7.1). */
  packUnitId?: number;
  /** e.g. "Strip of 15 Tablets". */
  packLabel?: string;
  batchNo: string;
  mfgDate: string;
  expiryDate: string;
  /** Per pack. */
  mrp: number;
  /** Store selling price per pack — defaults to MRP. */
  sellingPrice?: number;
  /** Purchase cost per pack (weighted when a batch is received again). */
  costPrice: number;
  barcode?: string;
  rack?: string;
  /** Loose units on hand (tablets, capsules … or whole bottles). */
  qtyOnHand: number;
  /** Quantity in packs, e.g. 3.5. */
  packs: number;
  /** Sellable units in one pack (1 for ml / g packs). */
  unitsPerPack: number;
  /** e.g. "Tablets", or the pack type when unitsPerPack is 1. */
  saleUnit: string;
  /** e.g. "Strip". */
  packType: string;
  /** Server-formatted quantity, e.g. "3 Strip + 5 Tablets". */
  qtyLabel: string;
  /** Stock value at cost (worked out by the server). */
  stockValue: number;
  supplierName: string;
  /** Originating GRN — batch traceability (BR-BAT-02 / REQ-BAT-07). */
  grnNumber: string;
  status: BatchStatus;
  /** Reason captured when a batch is manually blocked (REQ-BAT-04). */
  blockReason?: string;
}
