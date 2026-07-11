export type SalesReturnReason =
  | 'Damaged'
  | 'Expired'
  | 'Wrong Item'
  | 'Customer Changed Mind'
  | 'Adverse Reaction';

export type RefundMode = 'Cash' | 'Card' | 'UPI' | 'Credit Note';

export type SalesReturnStatus =
  'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Completed';

export interface SalesReturnItem {
  medicineId: number;
  medicineName: string;
  batchNo: string;
  /** Quantity sold on the original invoice line. */
  soldQty: number;
  /** Quantity being returned (0..soldQty). */
  returnQty: number;
  mrp: number;
  discountPct: number;
  gstSlab: number;
  /** BR-SRET-04 — restock to original batch when sealed/undamaged. */
  restock: boolean;
  /** Computed net refund for this line (net of discount, incl. GST). */
  refundAmount: number;
  /** Computed GST reversed for the returned quantity (BR-SRET-05). */
  gstReversal: number;
}

export interface SalesReturn {
  id: number;
  returnNumber: string;
  invoiceId: number;
  invoiceNo: string;
  customerName: string;
  returnDate: string;
  items: SalesReturnItem[];
  reasonCode: SalesReturnReason;
  refundMode: RefundMode;
  creditNoteNo: string;
  refundAmount: number;
  /** Total GST reversed across all returned lines (BR-SRET-05). */
  gstReversal: number;
  /** True when at least one line is flagged for restock. */
  restock: boolean;
  status: SalesReturnStatus;
}

export type CreateSalesReturnRequest = Omit<
  SalesReturn,
  'id' | 'returnNumber' | 'creditNoteNo'
>;
