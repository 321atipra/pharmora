/**
 * Batch lifecycle statuses (SCR-BAT / SCR-EXP).
 * Named `...Enum` to avoid colliding with the `BatchStatus` union type
 * alias in batch.interface.ts. Values are copied verbatim from that union
 * and the BatchService mock data.
 *
 * Shared by both the Batch and Expiry screens — the Expiry screen only uses
 * the NEAR_EXPIRY / EXPIRED / BLOCKED members. No separate expiry constant
 * file is created to avoid duplicating the same string values.
 */
export enum BatchStatusEnum {
  ACTIVE = 'Active',
  NEAR_EXPIRY = 'Near Expiry',
  EXPIRED = 'Expired',
  BLOCKED = 'Blocked',
  WRITTEN_OFF = 'Written Off',
}
