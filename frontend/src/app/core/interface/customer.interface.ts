/**
 * Customer type — a value of the CUSTOMER_TYPE lookup master ('Walk-in',
 * 'Registered', 'Credit', or one added there). Credit rules key on 'Credit'.
 */
export type CustomerType = string;
export type CustomerStatus = 'Active' | 'Inactive';

export interface Customer {
  id: number;
  name: string;
  phone: string;
  address: string;
  gstin: string;
  customerType: CustomerType;
  /** Applicable only when customerType === 'Credit' (BR-CUST-03). */
  creditLimit: number;
  /** Computed receivable in INR — read-only (REQ-CUST-07). */
  outstandingBalance: number;
  /** Computed loyalty balance — read-only (BR-CUST-05). */
  loyaltyPoints: number;
  status: CustomerStatus;
  /** True when purchase/prescription history or a non-zero balance exists — hard delete blocked (BR-CUST-07). */
  inUse: boolean;
}

/** Editable fields; balances and in-use are computed by the server. */
export type CreateCustomerRequest = Omit<
  Customer,
  'id' | 'outstandingBalance' | 'loyaltyPoints' | 'inUse'
>;

export type CustomerPaymentMode = 'Cash' | 'Card' | 'UPI' | 'Bank Transfer';

/** POST /api/customers/:id/payments */
export interface CustomerPaymentRequest {
  date: string;
  amount: number;
  paymentMode: CustomerPaymentMode;
  reference?: string;
}

export interface CustomerPurchase {
  id: number;
  customerId: number;
  invoiceNo: string;
  date: string;
  items: number;
  amount: number;
}
