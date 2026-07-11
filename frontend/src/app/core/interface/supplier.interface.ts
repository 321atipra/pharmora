export type PaymentTerm =
  'Advance' | 'COD' | 'Net 15' | 'Net 30' | 'Net 45' | 'Net 60' | 'Net 90';
export type SupplierStatus = 'Active' | 'Inactive';
export type SupplierTxnType = 'Purchase' | 'Purchase Return' | 'Payment';

export interface Supplier {
  id: number;
  name: string;
  gstin: string;
  drugLicenseNo: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  paymentTerm: PaymentTerm;
  /** Computed running payable in INR — read-only (BR-SUP-05 / REQ-SUP-05). */
  outstandingBalance: number;
  /** 1-5 star vendor rating (BR-SUP-05). */
  rating: number;
  status: SupplierStatus;
  /** True when linked PO/GRN/Return/Ledger rows exist — hard delete blocked (BR-SUP-03). */
  inUse: boolean;
}

export type CreateSupplierRequest = Omit<Supplier, 'id'>;

export interface SupplierLedgerEntry {
  id: number;
  supplierId: number;
  date: string;
  txnType: SupplierTxnType;
  referenceNo: string;
  debit: number;
  credit: number;
  balance: number;
}
