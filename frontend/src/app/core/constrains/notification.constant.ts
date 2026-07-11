/**
 * Alert / notification enums (SCR-NOTIF).
 * Values are verbatim from the notification mock data / filter options.
 */
export enum AlertSeverity {
  INFO = 'Info',
  WARNING = 'Warning',
  CRITICAL = 'Critical',
}

export enum AlertChannel {
  IN_APP = 'In-app',
  EMAIL = 'Email',
  SMS = 'SMS',
}

export enum AlertCategory {
  LOW_STOCK = 'Low Stock',
  NEAR_EXPIRY = 'Near Expiry',
  EXPIRED = 'Expired',
  PO_APPROVAL = 'PO Approval',
  DISCOUNT_APPROVAL = 'Discount Approval',
  PAYMENT_DUE = 'Payment Due',
  CREDIT_LIMIT = 'Credit Limit',
  SYSTEM = 'System',
}

export enum ReadStatus {
  READ = 'read',
  UNREAD = 'unread',
}
