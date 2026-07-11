export type StaffRole =
  'Admin' | 'Pharmacist' | 'Cashier' | 'Manager' | 'Store Keeper';
export type StaffStatus = 'Active' | 'Inactive';

export interface Staff {
  id: number;
  name: string;
  employeeId: string;
  role: StaffRole;
  phone: string;
  email: string;
  joiningDate: string;
  salary: number;
  status: StaffStatus;
  /** True when the staff member is referenced by other records — hard delete blocked. */
  inUse?: boolean;
}

export type CreateStaffRequest = Omit<Staff, 'id'>;
