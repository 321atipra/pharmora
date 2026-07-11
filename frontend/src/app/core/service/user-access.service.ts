import { Injectable, signal } from '@angular/core';
import { ApprovalLimit, Permission } from '../interface/user-access.interface';

/**
 * Role codes align to ROLES in user-access.interface.ts:
 * admin · manager · pharmacist · purchase · cashier · inventory · accountant · owner
 */
type RoleFlags = Partial<Record<string, boolean>>;

/** Build a full 8-role flag record; roles listed default to true, rest false. */
function grant(...codes: string[]): Record<string, boolean> {
  const all = [
    'admin',
    'manager',
    'pharmacist',
    'purchase',
    'cashier',
    'inventory',
    'accountant',
    'owner',
  ];
  const flags: RoleFlags = {};
  for (const code of all) flags[code] = codes.includes(code);
  return flags as Record<string, boolean>;
}

@Injectable({ providedIn: 'root' })
export class UserAccessService {
  // ── Role & Permission Matrix (SCR-USR-003) ─────────────────────────
  private readonly _permissions = signal<Permission[]>([
    {
      id: 1,
      module: 'Medicine',
      screenAction: 'View Medicine',
      roles: grant(
        'admin',
        'manager',
        'pharmacist',
        'purchase',
        'cashier',
        'inventory',
        'accountant',
        'owner',
      ),
    },
    {
      id: 2,
      module: 'Medicine',
      screenAction: 'Edit Medicine',
      roles: grant('admin', 'manager', 'pharmacist', 'owner'),
    },
    {
      id: 3,
      module: 'Purchase',
      screenAction: 'Create Purchase Order',
      roles: grant('admin', 'manager', 'purchase', 'owner'),
    },
    {
      id: 4,
      module: 'Purchase',
      screenAction: 'Approve Purchase Order',
      roles: grant('admin', 'manager', 'owner'),
    },
    {
      id: 5,
      module: 'Sales',
      screenAction: 'POS Billing',
      roles: grant('admin', 'manager', 'pharmacist', 'cashier', 'owner'),
    },
    {
      id: 6,
      module: 'Sales',
      screenAction: 'Sales Return',
      roles: grant('admin', 'manager', 'cashier', 'owner'),
    },
    {
      id: 7,
      module: 'Inventory',
      screenAction: 'Stock Adjustment',
      roles: grant('admin', 'manager', 'inventory', 'owner'),
    },
    {
      id: 8,
      module: 'Inventory',
      screenAction: 'Physical Stock Count',
      roles: grant('admin', 'manager', 'inventory', 'owner'),
    },
    {
      id: 9,
      module: 'Discount',
      screenAction: 'Configure Discount Rules',
      roles: grant('admin', 'manager', 'owner'),
    },
    {
      id: 10,
      module: 'Reports',
      screenAction: 'Run Reports',
      roles: grant('admin', 'manager', 'accountant', 'owner'),
    },
    {
      id: 11,
      module: 'Audit',
      screenAction: 'View Audit Trail',
      roles: grant('admin', 'accountant', 'owner'),
    },
    {
      id: 12,
      module: 'Users',
      screenAction: 'Manage Users & Roles',
      roles: grant('admin', 'owner'),
    },
    {
      id: 13,
      module: 'Settings',
      screenAction: 'Configure Settings',
      roles: grant('admin', 'owner'),
    },
    {
      id: 14,
      module: 'Customer',
      screenAction: 'Manage Customers',
      roles: grant('admin', 'manager', 'pharmacist', 'cashier', 'owner'),
    },
  ]);

  // ── Approval Limits Configuration (SCR-USR-004) ────────────────────
  private readonly _approvalLimits = signal<ApprovalLimit[]>([
    {
      roleName: 'System Administrator',
      maxDiscountPercent: 100,
      maxPoValue: 10000000,
      maxSalesReturnRefund: 1000000,
      maxStockAdjustmentQty: 100000,
    },
    {
      roleName: 'Store Manager',
      maxDiscountPercent: 25,
      maxPoValue: 200000,
      maxSalesReturnRefund: 50000,
      maxStockAdjustmentQty: 5000,
    },
    {
      roleName: 'Pharmacist',
      maxDiscountPercent: 10,
      maxPoValue: 0,
      maxSalesReturnRefund: 5000,
      maxStockAdjustmentQty: 500,
    },
    {
      roleName: 'Purchase Officer',
      maxDiscountPercent: 5,
      maxPoValue: 25000,
      maxSalesReturnRefund: 0,
      maxStockAdjustmentQty: 1000,
    },
    {
      roleName: 'Cashier/Billing Operator',
      maxDiscountPercent: 5,
      maxPoValue: 0,
      maxSalesReturnRefund: 5000,
      maxStockAdjustmentQty: 0,
    },
    {
      roleName: 'Inventory/Stock Clerk',
      maxDiscountPercent: 0,
      maxPoValue: 0,
      maxSalesReturnRefund: 0,
      maxStockAdjustmentQty: 2000,
    },
    {
      roleName: 'Accountant/Auditor',
      maxDiscountPercent: 0,
      maxPoValue: 0,
      maxSalesReturnRefund: 0,
      maxStockAdjustmentQty: 0,
    },
    {
      roleName: 'Owner/Proprietor',
      maxDiscountPercent: 100,
      maxPoValue: 10000000,
      maxSalesReturnRefund: 1000000,
      maxStockAdjustmentQty: 100000,
    },
  ]);

  getPermissions(): Permission[] {
    return this._permissions();
  }

  savePermissions(rows: Permission[]): void {
    this._permissions.set(rows.map((r) => ({ ...r, roles: { ...r.roles } })));
  }

  getApprovalLimits(): ApprovalLimit[] {
    return this._approvalLimits();
  }

  saveApprovalLimits(rows: ApprovalLimit[]): void {
    this._approvalLimits.set(rows.map((r) => ({ ...r })));
  }
}
