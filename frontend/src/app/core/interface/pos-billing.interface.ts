/** GST inside the bill for one rate; CGST and SGST are half each. */
export interface GstSummaryRow {
  gstRate: number;
  taxable: number;
  cgst: number;
  sgst: number;
}

/** Bill totals — prices include GST, so GST is worked out backwards, never added. */
export interface BillTotals {
  /** Σ price × qty (MRP / selling price value, GST included). */
  subTotal: number;
  itemDiscount: number;
  billDiscount: number;
  /** Value before GST. */
  taxableTotal: number;
  /** GST included in the items. */
  gstTotal: number;
  cgst: number;
  sgst: number;
  gstSummary: GstSummaryRow[];
  roundOff: number;
  grandTotal: number;
}
