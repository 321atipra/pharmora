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
  invoicePrefix: string;
  defaultGstSlab: number;
  currency: string;
  lowStockAlert: number;
}

export type UpdateStoreProfileRequest = StoreProfile;
