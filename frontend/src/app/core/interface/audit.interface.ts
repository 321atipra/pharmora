import { AuditActionType } from '@/core/constrains/audit.constant';

/**
 * A single immutable audit-trail record (SCR-AUD-001).
 * Audit logs are append-only — never created, edited or deleted from the UI.
 */
export interface AuditLog {
  id: number;
  /** ISO-8601 timestamp of when the action occurred. */
  timestamp: string;
  userId: string;
  userName: string;
  role: string;
  action: AuditActionType;
  /** Business entity affected, e.g. 'Medicine', 'Purchase Order', 'Sales Invoice'. */
  entity: string;
  /** Identifier of the affected record within the entity. */
  recordId: string;
  /** JSON snapshot before the change; empty string for Create actions. */
  beforeValue: string;
  /** JSON snapshot after the change. */
  afterValue: string;
  ipAddress: string;
}
