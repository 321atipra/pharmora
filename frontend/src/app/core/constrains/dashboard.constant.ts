/**
 * Dashboard enums (SCR-DASH).
 * Values are verbatim from the dashboard mock data (recent sales / near-expiry).
 */
export enum SaleStatus {
  PAID = 'Paid',
  PENDING = 'Pending',
  REFUNDED = 'Refunded',
}

export enum ExpiryAlertLevel {
  CRITICAL = 'Critical',
  WARNING = 'Warning',
  WATCH = 'Watch',
}
