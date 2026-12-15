export interface SettingGroup {
  id: number;
  name: string;
  description: string;
  icon: string;
  updatedAt: string;
}

export interface StoreProfile {
  storeName: string;
  drugLicenseNo: string;
  gstin: string;
  address: string;
  phone: string;
  email: string;
  /** Proprietor / owner shown on bills. */
  ownerName?: string;
  /** Registered pharmacist in charge of the store. */
  pharmacistName?: string;
  pharmacistRegNo?: string;
  /** 2–10 capital letters; bills are numbered like INV-2026-0001. */
  invoicePrefix: string;
  /** Days before expiry when a batch counts as near expiry. */
  nearExpiryDays: number;
  /** Last saved (ISO date-time); empty until the store is set up. */
  updatedAt?: string;
}

export type UpdateStoreProfileRequest = Omit<StoreProfile, 'updatedAt'>;
