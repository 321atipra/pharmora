/**
 * User & Role Management (USR module) — shared access-control models.
 *
 * The 8 canonical roles are the columns of both the Role & Permission Matrix
 * (SCR-USR-003) and the Approval Limits Configuration grid (SCR-USR-004).
 * `Permission.roles` is keyed by `RoleDef.code`; iterate `ROLES` (in order) to
 * render the columns so the code order is the single source of truth.
 */
export interface RoleDef {
  code: string;
  name: string;
}

/** Canonical role order — drives both matrix and limits columns. */
export const ROLES: RoleDef[] = [
  { code: 'admin', name: 'System Administrator' },
  { code: 'manager', name: 'Store Manager' },
  { code: 'pharmacist', name: 'Pharmacist' },
  { code: 'purchase', name: 'Purchase Officer' },
  { code: 'cashier', name: 'Cashier/Billing Operator' },
  { code: 'inventory', name: 'Inventory/Stock Clerk' },
  { code: 'accountant', name: 'Accountant/Auditor' },
  { code: 'owner', name: 'Owner/Proprietor' },
];

/** One permission row = a screen/action within a module, toggled per role. */
export interface Permission {
  id: number;
  module: string;
  screenAction: string;
  /** Keyed by RoleDef.code — true when that role has access. */
  roles: Record<string, boolean>;
}

/** One approval-limit row = the four transaction ceilings for a single role. */
export interface ApprovalLimit {
  roleName: string;
  maxDiscountPercent: number;
  maxPoValue: number;
  maxSalesReturnRefund: number;
  maxStockAdjustmentQty: number;
}
