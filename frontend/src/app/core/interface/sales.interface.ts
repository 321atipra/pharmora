/**
 * Sale payment mode — a value of the SALE_PAYMENT_MODE lookup master ('Cash',
 * 'Card', 'UPI', 'Credit', or one added there). Credit rules key on 'Credit'.
 */
export type PaymentMode = string;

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
  /** Batch Inventory id the packs are taken from. */
  batchId?: number;
  /** Pack sold, e.g. "Strip of 15 Tablets". */
  packUnitId?: number;
  packLabel?: string;
  expiryDate?: string;
  scheduleType: ScheduleType;
  qty: number;
  /** Price charged per pack (the batch selling price). */
  mrp: number;
  /** Printed MRP of the batch, per pack. */
  printedMrp?: number;
  discountPct: number;
  gstSlab: number;
  /** Computed = qty * mrp * (1 - discountPct / 100) * (1 + gstSlab / 100). */
  lineTotal: number;
}

/** Doctor + Rx reference captured for Schedule H/H1/X lines (BR-SAL-03). */
export interface PrescriptionRef {
  doctorId: number | null;
  doctorName: string;
  prescriptionNo: string;
}

export interface SalesInvoice {
  id: number;
  /** Given by the server when the bill is finalised; held bills show "BILL-<id>". */
  invoiceNumber: string;
  invoiceDate: string;
  /** Nullable for walk-in customers. */
  customerId: number | null;
  customerName: string;
  items: SaleItem[];
  subTotal: number;
  itemDiscount: number;
  billDiscount: number;
  discountTotal: number;
  gstTotal: number;
  roundOff: number;
  grandTotal: number;
  paymentMode: PaymentMode;
  paidAmount: number;
  balanceDue: number;
  status: SalesInvoiceStatus;
  cancelReason?: string;
  prescriptionRef?: PrescriptionRef;
}

/** Body of POST /api/sales and PUT /api/sales/:id — the server prices the lines. */
export interface SaveSaleRequest {
  status: 'Held' | 'Paid' | 'Credit';
  invoiceDate?: string;
  customerId?: number | null;
  customerName?: string;
  doctorId?: number | null;
  prescriptionNo?: string;
  paymentMode: PaymentMode;
  paidAmount?: number;
  billDiscount?: number;
  items: { batchId: number; qty: number; discountPct: number }[];
}
