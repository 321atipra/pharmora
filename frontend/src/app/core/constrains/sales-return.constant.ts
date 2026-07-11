/**
 * Sales-return domain constants (TS-08 / ARCH-07).
 * Values are verbatim copies of the `SalesReturnReason` / `RefundMode` unions
 * in `core/interface/sales-return.interface.ts`. Return statuses
 * (Draft / Pending Approval / Approved / Rejected / Completed) are reused from
 * `StatusConstant`, and schedule types from `ScheduleTypeConstant`
 * (see `sales.constant.ts`).
 */
export enum SalesReturnReasonConstant {
  DAMAGED = 'Damaged',
  EXPIRED = 'Expired',
  WRONG_ITEM = 'Wrong Item',
  CUSTOMER_CHANGED_MIND = 'Customer Changed Mind',
  ADVERSE_REACTION = 'Adverse Reaction',
}

export enum RefundModeConstant {
  CASH = 'Cash',
  CARD = 'Card',
  UPI = 'UPI',
  CREDIT_NOTE = 'Credit Note',
}
