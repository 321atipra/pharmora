export type StaffRole =
  'Admin' | 'Pharmacist' | 'Cashier' | 'Manager' | 'Store Keeper';
export type StaffStatus = 'Active' | 'Inactive';
/** A value of the GENDER lookup master ('Male', 'Female', 'Other', …). */
export type StaffGender = string;

/** An Indian postal address. */
export interface StaffAddress {
  houseStreet: string;
  areaLocality?: string;
  landmark?: string;
  city: string;
  district?: string;
  state: string;
  pincode: string;
}

export interface Staff {
  id: number;
  name: string;
  employeeId: string;
  phone: string;
  email: string;
  joiningDate: string;
  gender?: StaffGender;
  /** ISO date; age is calculated from it. */
  dateOfBirth?: string;
  permanentAddress?: StaffAddress;
  communicationAddress?: StaffAddress;
  /** True when the communication address is the same as the permanent one. */
  sameAsPermanent?: boolean;
  /** Permanent Account Number, e.g. ABCDE1234F. */
  pan?: string;
  /** 12-digit Aadhaar number (stored without spaces). */
  aadhaar?: string;
  status: StaffStatus;
  /** True when the staff member is referenced by other records — hard delete blocked. */
  inUse?: boolean;
}

export type CreateStaffRequest = Omit<Staff, 'id'>;
