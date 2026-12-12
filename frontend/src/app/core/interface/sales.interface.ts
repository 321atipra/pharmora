export type PaymentMode = 'Cash' | 'Card' | 'UPI' | 'Credit';

export type SalesInvoiceStatus = 'Paid' | 'Credit' | 'Held' | 'Cancelled';

export type ScheduleType = 'OTC' | 'H' | 'H1' | 'X';

/** A sellable batch of a medicine (FEFO reference — owned by Batch Management). */
export interface SaleBatch {
  /** Batch Inventory id — the batch stock is taken from on checkout. */
  batchId: number;
  batchNo: string;
  expiryDate: string;
  /** Packs available. */
  availableQty: number;
  /** Per pack. */
  mrp: number;
  /** Store price per pack (≤ MRP) — what the customer is charged. */
  sellingPrice: number;
  packUnitId?: number;
  packLabel?: string;
  blocked: boolean;
}

export interface SaleItem {
  medicineId: number;
  medicineName: string;
  batchNo: string;
  /** Batch Inventory id (absent on older invoices). */
  batchId?: number;
  /** Pack sold, e.g. "Strip of 15 Tablets". */
  packUnitId?: number;
  packLabel?: string;
  scheduleType: ScheduleType;
  qty: number;
  mrp: number;
  discountPct: number;
  gstSlab: number;
  /** Computed = qty * mrp * (1 - discountPct / 100) * (1 + gstSlab / 100). */
  lineTotal: number;
}

/** Doctor + Rx reference captured for Schedule H/H1/X lines (BR-SAL-03). */
export interface PrescriptionRef {
  doctorName: string;
  prescriptionNo: string;
}

export interface SalesInvoice {
  id: number;
  invoiceNumber: string;
  invoiceDate: string;
  /** Nullable for walk-in customers. */
  customerId: number | null;
  customerName: string;
  items: SaleItem[];
  subTotal: number;
  discountTotal: number;
  gstTotal: number;
  roundOff: number;
  grandTotal: number;
  paymentMode: PaymentMode;
  paidAmount: number;
  status: SalesInvoiceStatus;
  prescriptionRef?: PrescriptionRef;
}

export type CreateSalesInvoiceRequest = Omit<
  SalesInvoice,
  'id' | 'invoiceNumber'
>;
