/**
 * Supplier domain constants (TS-08 / ARCH-07).
 * Values are verbatim copies of the `PaymentTerm` / `SupplierTxnType` unions in
 * `core/interface/supplier.interface.ts` and the supplier option arrays.
 * Statuses (Active / Inactive) are reused from `StatusConstant`.
 */
export enum SupplierPaymentTerm {
  ADVANCE = 'Advance',
  COD = 'COD',
  NET_15 = 'Net 15',
  NET_30 = 'Net 30',
  NET_45 = 'Net 45',
  NET_60 = 'Net 60',
  NET_90 = 'Net 90',
}

export enum SupplierTransactionType {
  PURCHASE = 'Purchase',
  PAYMENT = 'Payment',
  PURCHASE_RETURN = 'Purchase Return',
}
