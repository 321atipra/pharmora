/**
 * Purchase-order domain constants (TS-08 / ARCH-07).
 * Values are verbatim copies of the `POStatus` / `POPackType` unions in
 * `core/interface/purchase.interface.ts`. Statuses that already exist in
 * `StatusConstant` (Draft / Pending Approval / Approved) are reused from there.
 */
export enum PurchaseOrderStatus {
  RECEIVED = 'Received',
  PARTIALLY_RECEIVED = 'Partially Received',
  CANCELLED = 'Cancelled',
}

export enum PurchasePackType {
  STRIP = 'Strip',
  BOX = 'Box',
  LOOSE = 'Loose',
}
