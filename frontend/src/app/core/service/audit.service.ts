import { Injectable, inject, signal } from '@angular/core';
import { AuditLog } from '../interface/audit.interface';
import { AuditActionType } from '../constrains/audit.constant';
import { ApiService } from './api.service';
import type { Loadable } from './data-sync.service';

/** Audit row as GET /api/audit-logs returns it. */
interface AuditLogDto {
  id: number;
  timestamp: string;
  userId: number | null;
  userName: string;
  action: string;
  /** First segment of the API path, e.g. "sales", "purchase-orders". */
  entity: string;
  recordId: string | null;
  method: string;
  path: string;
  afterValue: unknown;
  ipAddress: string | null;
}

/** API path segment → the business entity name the screen shows and filters on. */
const ENTITY_NAMES: Record<string, string> = {
  categories: 'Category',
  compositions: 'Composition',
  customers: 'Customer',
  doctors: 'Doctor',
  medicines: 'Medicine',
  notifications: 'Notification',
  'pack-units': 'Pack Unit',
  'purchase-orders': 'Purchase Order',
  sales: 'Sales Invoice',
  settings: 'Settings',
  staff: 'User',
  'stock-ins': 'Stock In',
  suppliers: 'Supplier',
};

function entityName(d: AuditLogDto): string {
  if (d.entity === 'stock') {
    return /\/adjustments(\/|$)/.test(d.path) ? 'Stock Adjustment' : 'Batch';
  }
  return ENTITY_NAMES[d.entity] ?? d.entity;
}

const toAuditLog = (d: AuditLogDto): AuditLog => ({
  id: d.id,
  timestamp: d.timestamp,
  userId: d.userId === null ? '' : String(d.userId),
  userName: d.userName,
  // the API does not record the user's role or the value before a change
  role: '',
  action: d.action as AuditActionType,
  entity: entityName(d),
  recordId: d.recordId ?? '',
  beforeValue: '',
  afterValue:
    d.afterValue === null || d.afterValue === undefined
      ? ''
      : JSON.stringify(d.afterValue),
  ipAddress: d.ipAddress ?? '',
});

/**
 * Read-only audit-log store (SCR-AUD-001), loaded from GET /api/audit-logs.
 * Audit records are IMMUTABLE — the server writes them; this service only
 * reads them.
 */
@Injectable({ providedIn: 'root' })
export class AuditService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<AuditLog[]>([]);
  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<AuditLogDto[]>('audit-logs', { limit: 1000 });
    this._items.set(rows.map(toAuditLog));
  }

  getAll(): AuditLog[] {
    return this._items();
  }

  getById(id: number): AuditLog | undefined {
    return this._items().find((i) => i.id === id);
  }
}
