import { GstSlab } from './medicine.interface';

/** Draft = saved without changing stock; Posted = stock added (BRD 6.2 / 7.1). */
export type StockInStatus = 'Draft' | 'Posted';
export type StockInPaymentStatus = 'Unpaid' | 'Partially Paid' | 'Paid';
export type StockInPaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Card';
export type StockInDiscountType = 'Percent' | 'Amount';

/** One batch allocation of a purchase line (BRD 5.2 / 5.3). Quantities are in packs. */
export interface StockInBatch {
  batchNo: string;
  /** yyyy-MM-dd, optional. */
  mfgDate: string;
  /** yyyy-MM-dd. A month/year-only label is stored as the last day of that month. */
  expiryDate: string;
  /** Per pack. */
  mrp: number;
  /** Per pack — defaults to MRP. */
  sellingPrice: number;
  barcode: string;
  rack: string;
  /** Chargeable packs received. */
  receivedQty: number;
  freeQty: number;
  rejectedQty: number;
}

/** One medicine + pack on the supplier invoice (BRD 5.1 / 5.3). */
export interface StockInLine {
  medicineId: number;
  medicineName: string;
  medicineCode: string;
  packUnitId: number;
  packLabel: string;
  /** Actual supplier rate per pack for this purchase, excluding GST. */
  purchaseRate: number;
  discountType: StockInDiscountType;
  discountValue: number;
  gstSlab: GstSlab;
  hsnCode: string;
  batches: StockInBatch[];
}

/** Calculated money for one line (BRD 5.3). */
export interface StockInLineTotals {
  chargeableQty: number;
  acceptedQty: number;
  gross: number;
  discount: number;
  taxable: number;
  gst: number;
  total: number;
}

/** Calculated money for the whole receipt (BRD 6.1). */
export interface StockInSummary {
  subtotal: number;
  lineDiscount: number;
  invoiceDiscount: number;
  taxable: number;
  gst: number;
  additionalCharges: number;
  invoiceTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: StockInPaymentStatus;
}

/** A goods receipt from a supplier (BRD 4.2 / 4.3). */
export interface StockIn {
  id: number;
  /** System-generated, e.g. GRN-2026-0501. */
  grnNumber: string;
  supplierId: number;
  supplierName: string;
  /** Purchase order this receipt fills, if any. */
  purchaseOrderId?: number;
  poNumber?: string;
  invoiceNo: string;
  /** yyyy-MM-dd */
  invoiceDate: string;
  /** yyyy-MM-dd */
  receivedDate: string;
  store: string;
  remarks: string;
  lines: StockInLine[];
  invoiceDiscount: number;
  additionalCharges: number;
  paymentMode: StockInPaymentMode | null;
  amountPaid: number;
  paymentDate: string;
  paymentRef: string;
  dueDate: string;
  status: StockInStatus;
  /** Totals at save time — a posted receipt never changes. */
  summary: StockInSummary;
}

export type SaveStockInRequest = Omit<StockIn, 'id' | 'grnNumber' | 'status' | 'summary' | 'poNumber'>;
