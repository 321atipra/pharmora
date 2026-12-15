import type { GstSummaryRow } from './pos-billing.interface';

/**
 * Sale payment mode — a value of the SALE_PAYMENT_MODE lookup master ('Cash',
 * 'Card', 'UPI', 'Credit', or one added there). Credit rules key on 'Credit'.
 */
export type PaymentMode = string;

export type SalesInvoiceStatus = 'Paid' | 'Credit' | 'Held' | 'Cancelled';

export type ScheduleType = 'OTC' | 'H' | 'H1' | 'X';

export type { GstSummaryRow };

/**
 * How a pack is counted: stock and sale quantities are loose units
 * (tablets, capsules …); packs measured in ml / g count whole (unitsPerPack 1).
 */
export interface UnitInfo {
  /** Sellable units in one pack (1 for bottles / tubes). */
  unitsPerPack: number;
  /** e.g. "Tablets", or the pack type ("Bottle") when unitsPerPack is 1. */
  saleUnit: string;
  /** e.g. "Strip". */
  packType: string;
  /** Server-formatted quantity, e.g. "3 Strip + 5 Tablets". */
  qtyLabel: string;
}

/** A sellable batch of a medicine (FEFO reference — owned by Batch Management). */
export interface SaleBatch extends UnitInfo {
  /** Batch Inventory id — the batch stock is taken from on checkout. */
  batchId: number;
  batchNo: string;
  expiryDate: string;
  /** Loose units available. */
  availableQty: number;
  /** Per pack, GST included. */
  mrp: number;
  /** Store price per pack (≤ MRP, GST included) — what the customer is charged. */
  sellingPrice: number;
  /** sellingPrice / unitsPerPack, rounded to paise. */
  unitPrice: number;
  nearExpiry?: boolean;
  packUnitId?: number;
  packLabel?: string;
  blocked: boolean;
}

export interface SaleItem extends Partial<UnitInfo> {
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
  /** Loose units sold. */
  qty: number;
  /** Price charged per pack, GST included (the batch selling price). */
  mrp: number;
  /** Printed MRP of the batch, per pack. */
  printedMrp?: number;
  discountPct: number;
  gstSlab: number;
  hsnCode?: string | null;
  /** Charged for the line, GST included, after the line discount. */
  lineTotal: number;
  /** Line value before GST. */
  taxableValue?: number;
  /** GST included in the line. */
  gstAmount?: number;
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
  /** ISO date-time the bill was saved (printed time). */
  createdAt?: string;
  /** Nullable for walk-in customers. */
  customerId: number | null;
  customerName: string;
  items: SaleItem[];
  subTotal: number;
  itemDiscount: number;
  billDiscount: number;
  discountTotal: number;
  /** Value before GST. */
  taxableTotal: number;
  /** GST included in the items. */
  gstTotal: number;
  /** GST per rate (sorted by rate). */
  gstSummary: GstSummaryRow[];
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
  /** qty is in loose units. */
  items: { batchId: number; qty: number; discountPct: number }[];
}
