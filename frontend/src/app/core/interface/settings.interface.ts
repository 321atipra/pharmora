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
  invoicePrefix: string;
  defaultGstSlab: number;
  lowStockAlert: number;
}

export type UpdateStoreProfileRequest = StoreProfile;
