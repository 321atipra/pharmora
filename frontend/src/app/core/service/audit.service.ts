import { Injectable, signal } from '@angular/core';
import { AuditLog } from '../interface/audit.interface';
import { AuditActionType } from '../constrains/audit.constant';

/**
 * Read-only audit-log store (SCR-AUD-001).
 * Audit records are IMMUTABLE — this service intentionally exposes no
 * create / update / delete operations, only retrieval.
 */
@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly _items = signal<AuditLog[]>([
    {
      id: 1,
      timestamp: '2026-07-09T09:14:22',
      userId: 'admin01',
      userName: 'Rajesh Menon',
      role: 'System Administrator',
      action: AuditActionType.UPDATE,
      entity: 'User',
      recordId: 'USR-0042',
      beforeValue: '{"role":"Cashier","status":"Active"}',
      afterValue: '{"role":"Store Manager","status":"Active"}',
      ipAddress: '10.0.0.12',
    },
    {
      id: 2,
      timestamp: '2026-07-09T08:57:03',
      userId: 'store02',
      userName: 'Anita Deshpande',
      role: 'Store Manager',
      action: AuditActionType.APPROVE,
      entity: 'Purchase Order',
      recordId: 'PO-2026-0451',
      beforeValue: '{"status":"Pending Approval","grandTotal":142500}',
      afterValue: '{"status":"Approved","grandTotal":142500}',
      ipAddress: '10.0.0.24',
    },
    {
      id: 3,
      timestamp: '2026-07-09T08:41:10',
      userId: 'pharm03',
      userName: 'Suresh Kumar',
      role: 'Pharmacist',
      action: AuditActionType.CREATE,
      entity: 'Medicine',
      recordId: 'MED-1187',
      beforeValue: '',
      afterValue:
        '{"brandName":"Azithral 500","genericName":"Azithromycin","schedule":"H"}',
      ipAddress: '10.0.0.31',
    },
    {
      id: 4,
      timestamp: '2026-07-08T18:22:47',
      userId: 'purch04',
      userName: 'Farhan Sheikh',
      role: 'Purchase Officer',
      action: AuditActionType.CREATE,
      entity: 'Purchase Order',
      recordId: 'PO-2026-0450',
      beforeValue: '',
      afterValue: '{"supplier":"MediSupply Pvt Ltd","grandTotal":18750}',
      ipAddress: '10.0.0.18',
    },
    {
      id: 5,
      timestamp: '2026-07-08T16:05:33',
      userId: 'cash05',
      userName: 'Deepa Nair',
      role: 'Billing Operator',
      action: AuditActionType.CREATE,
      entity: 'Sales Invoice',
      recordId: 'INV-2026-3391',
      beforeValue: '',
      afterValue: '{"customer":"Walk-in","grandTotal":642.5,"items":4}',
      ipAddress: '10.0.0.44',
    },
    {
      id: 6,
      timestamp: '2026-07-08T15:47:19',
      userId: 'cash05',
      userName: 'Deepa Nair',
      role: 'Billing Operator',
      action: AuditActionType.DELETE,
      entity: 'Sales Invoice',
      recordId: 'INV-2026-3388',
      beforeValue: '{"status":"Draft","grandTotal":210}',
      afterValue: '{"status":"Voided"}',
      ipAddress: '10.0.0.44',
    },
    {
      id: 7,
      timestamp: '2026-07-08T14:12:58',
      userId: 'store02',
      userName: 'Anita Deshpande',
      role: 'Store Manager',
      action: AuditActionType.APPROVE,
      entity: 'Stock Adjustment',
      recordId: 'ADJ-2026-0088',
      beforeValue: '{"status":"Pending","variance":-12}',
      afterValue: '{"status":"Approved","variance":-12}',
      ipAddress: '10.0.0.24',
    },
    {
      id: 8,
      timestamp: '2026-07-08T11:38:41',
      userId: 'clerk06',
      userName: 'Manoj Pillai',
      role: 'Inventory Clerk',
      action: AuditActionType.CREATE,
      entity: 'Stock Adjustment',
      recordId: 'ADJ-2026-0088',
      beforeValue: '',
      afterValue: '{"reason":"Damage","variance":-12,"status":"Pending"}',
      ipAddress: '10.0.0.52',
    },
    {
      id: 9,
      timestamp: '2026-07-07T17:29:04',
      userId: 'acct07',
      userName: 'Priya Ramachandran',
      role: 'Accountant',
      action: AuditActionType.UPDATE,
      entity: 'Discount Rule',
      recordId: 'DSC-0021',
      beforeValue: '{"discountValue":5,"combinable":false}',
      afterValue: '{"discountValue":8,"combinable":true}',
      ipAddress: '10.0.0.61',
    },
    {
      id: 10,
      timestamp: '2026-07-07T13:16:50',
      userId: 'admin01',
      userName: 'Rajesh Menon',
      role: 'System Administrator',
      action: AuditActionType.DELETE,
      entity: 'Discount Rule',
      recordId: 'DSC-0019',
      beforeValue: '{"ruleName":"Monsoon Offer","discountValue":10}',
      afterValue: '{}',
      ipAddress: '10.0.0.12',
    },
    {
      id: 11,
      timestamp: '2026-07-07T10:44:27',
      userId: 'pharm03',
      userName: 'Suresh Kumar',
      role: 'Pharmacist',
      action: AuditActionType.UPDATE,
      entity: 'Medicine',
      recordId: 'MED-1043',
      beforeValue: '{"mrp":95,"reorderLevel":20}',
      afterValue: '{"mrp":110,"reorderLevel":30}',
      ipAddress: '10.0.0.31',
    },
    {
      id: 12,
      timestamp: '2026-07-06T19:01:15',
      userId: 'store02',
      userName: 'Anita Deshpande',
      role: 'Store Manager',
      action: AuditActionType.APPROVE,
      entity: 'Purchase Order',
      recordId: 'PO-2026-0448',
      beforeValue: '{"status":"Pending Approval","grandTotal":245000}',
      afterValue: '{"status":"Approved","grandTotal":245000}',
      ipAddress: '10.0.0.24',
    },
  ]);

  getAll(): AuditLog[] {
    return this._items();
  }

  getById(id: number): AuditLog | undefined {
    return this._items().find((i) => i.id === id);
  }
}
