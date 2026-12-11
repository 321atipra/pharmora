export type StaffRole =
  'Admin' | 'Pharmacist' | 'Cashier' | 'Manager' | 'Store Keeper';
export type StaffStatus = 'Active' | 'Inactive';

export interface Staff {
  id: number;
  name: string;
  employeeId: string;
  phone: string;
  email: string;
  joiningDate: string;
  status: StaffStatus;
  /** True when the staff member is referenced by other records — hard delete blocked. */
  inUse?: boolean;
}

export type CreateStaffRequest = Omit<Staff, 'id'>;
