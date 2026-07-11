/**
 * Discount rule types (SCR-DISC).
 * Named `...Enum` to avoid colliding with the `DiscountType` union type
 * alias in discount.interface.ts. Values are verbatim.
 */
export enum DiscountTypeEnum {
  PERCENTAGE = 'Percentage',
  FLAT = 'Flat',
  BUY_X_GET_Y = 'BuyXGetY',
}

/**
 * Discount rule lifecycle statuses (SCR-DISC).
 * Named `...Enum` to avoid colliding with the `DiscountStatus` union type
 * alias in discount.interface.ts. Kept as a single cohesive domain enum
 * (rather than reusing StatusConstant for ACTIVE/INACTIVE only) so every
 * status in the discount status column resolves from one source. Values
 * are copied verbatim from the union and the DiscountService mock data.
 */
export enum DiscountStatusEnum {
  ACTIVE = 'Active',
  INACTIVE = 'Inactive',
  SCHEDULED = 'Scheduled',
  EXPIRED = 'Expired',
}
