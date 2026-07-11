/**
 * Stock ledger movement types (SCR-INV-001).
 * Values mirror `MovementType` in inventory.interface.ts verbatim.
 */
export enum StockMovementType {
  OPENING = 'Opening',
  PURCHASE = 'Purchase',
  SALE = 'Sale',
  SALES_RETURN = 'Sales Return',
  PURCHASE_RETURN = 'Purchase Return',
  ADJUSTMENT = 'Adjustment',
}

/**
 * Stock adjustment direction (SCR-INV-002).
 * Named `...Enum` to avoid colliding with the `AdjustmentType` union
 * type alias in inventory.interface.ts. Values are verbatim.
 */
export enum AdjustmentTypeEnum {
  INCREASE = 'Increase',
  DECREASE = 'Decrease',
}
