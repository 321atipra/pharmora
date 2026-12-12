export type POStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Partially Received'
  | 'Received'
  | 'Cancelled';

export type POPackType = 'Strip' | 'Box' | 'Loose';

export interface POItem {
  medicineId: number;
  medicineName: string;
  batchNo?: string;
  /** yyyy-mm-dd */
  expiryDate?: string;
  /** Number of packs ordered. */
  qty: number;
  /** Pack type — Strip, Box, Bottle… (older orders: Strip / Box / Loose). */
  packType: POPackType | string;
  /** Pack Size picked for the medicine, e.g. "Strip of 10 Tablets". */
  packUnitId?: number;
  packLabel?: string;
  /** Sellable units in one pack (10 for a strip of 10, 1 for a bottle). */
  unitsPerPack?: number;
  /** qty × unitsPerPack. */
  totalQty?: number;
  /** Purchase rate per pack. */
  rate: number;
  /** MRP per pack (selling ceiling). */
  mrp?: number;
  /** Selling price per unit. */
  sellingPrice?: number;
  dosageForm?: string;
  barcode?: string;
  /** Supplier invoice number for this line. */
  invoiceNo?: string;
  gstSlab: number;
  /** Computed = qty (packs) * rate * (1 + gstSlab / 100). */
  lineTotal: number;
}

export interface PurchaseOrder {
  id: number;
  poNumber: string;
  supplierId: number;
  supplierName: string;
  orderDate: string;
  expectedDate: string;
  status: POStatus;
  items: POItem[];
  subTotal: number;
  gstTotal: number;
  grandTotal: number;
  remarks: string;
  approvedBy: string;
}

export type CreatePurchaseOrderRequest = Omit<PurchaseOrder, 'id' | 'poNumber'>;

export interface GRNItem {
  medicineId: number;
  medicineName: string;
  orderedQty: number;
  batchNo: string;
  expiryDate: string;
  mrp: number;
  receivedQty: number;
  freeQty: number;
  gstSlab: number;
}

export interface GRN {
  id: number;
  grnNumber: string;
  poId: number;
  poNumber: string;
  supplierName: string;
  receiptDate: string;
  items: GRNItem[];
}

export interface PurchaseInvoiceItem {
  medicineId: number;
  medicineName: string;
  qty: number;
  rate: number;
  gstSlab: number;
}

export interface PurchaseInvoice {
  id: number;
  invoiceNumber: string;
  supplierInvoiceNo: string;
  poId: number;
  invoiceDate: string;
  items: PurchaseInvoiceItem[];
}

/** One reconciliation row for the 3-way match screen. */
export interface MatchRow {
  medicineName: string;
  poQty: number;
  grnQty: number;
  invoiceQty: number;
  poRate: number;
  invoiceRate: number;
  poGst: number;
  invoiceGst: number;
  matched: boolean;
}
