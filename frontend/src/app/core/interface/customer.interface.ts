export type CustomerType = 'Walk-in' | 'Registered' | 'Credit';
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

export type CreateCustomerRequest = Omit<Customer, 'id'>;

export interface CustomerPurchase {
  id: number;
  customerId: number;
  invoiceNo: string;
  date: string;
  items: number;
  amount: number;
}
