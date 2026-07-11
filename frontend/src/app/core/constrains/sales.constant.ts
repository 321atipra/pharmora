/**
 * Sales domain constants (TS-08 / ARCH-07).
 * Values are verbatim copies of the `SalesInvoiceStatus` / `PaymentMode` /
 * `ScheduleType` unions in `core/interface/sales.interface.ts`.
 * `ScheduleTypeConstant` is the single source of truth for schedule types and
 * is reused by the sales-return module too.
 */
export enum InvoiceStatus {
  PAID = 'Paid',
  CREDIT = 'Credit',
  HELD = 'Held',
  CANCELLED = 'Cancelled',
}

export enum PaymentModeConstant {
  CASH = 'Cash',
  CARD = 'Card',
  UPI = 'UPI',
  CREDIT = 'Credit',
}

export enum ScheduleTypeConstant {
  OTC = 'OTC',
  H = 'H',
  H1 = 'H1',
  X = 'X',
}
