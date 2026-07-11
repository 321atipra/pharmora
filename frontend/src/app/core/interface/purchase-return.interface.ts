export type PurchaseReturnStatus =
  'Draft' | 'Pending Approval' | 'Approved' | 'Completed';

export type ReturnReasonCode =
  'Expired' | 'Damaged' | 'Near Expiry' | 'Wrong Supply' | 'Overstock';

export interface PurchaseReturnItem {
  medicineId: number;
  medicineName: string;
  batchNo: string;
  qty: number;
  rate: number;
  gstSlab: number;
  reasonCode: ReturnReasonCode;
  /** Computed = qty * rate * (1 + gstSlab / 100). */
  lineTotal: number;
}

export interface PurchaseReturn {
  id: number;
  returnNumber: string;
  supplierId: number;
  supplierName: string;
  grnReference: string;
  returnDate: string;
  reasonCode: ReturnReasonCode;
  debitNoteNo: string;
  items: PurchaseReturnItem[];
  total: number;
  status: PurchaseReturnStatus;
}

export type CreatePurchaseReturnRequest = Omit<
  PurchaseReturn,
  'id' | 'returnNumber' | 'debitNoteNo'
>;
