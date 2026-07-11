/**
 * Purchase-return domain constants (TS-08 / ARCH-07).
 * Values are verbatim copies of the `ReturnReasonCode` union in
 * `core/interface/purchase-return.interface.ts`. Return statuses
 * (Draft / Pending Approval / Approved / Completed) are reused from
 * `StatusConstant`.
 */
export enum PurchaseReturnReason {
  EXPIRED = 'Expired',
  DAMAGED = 'Damaged',
  NEAR_EXPIRY = 'Near Expiry',
  WRONG_SUPPLY = 'Wrong Supply',
  OVERSTOCK = 'Overstock',
}
