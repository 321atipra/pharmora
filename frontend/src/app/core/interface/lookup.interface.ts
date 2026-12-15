/**
 * Lookup master — the values behind business dropdowns (medicine types, pack
 * types, GST slabs, payment terms, …), kept in one table on the server so they
 * can be managed from the Master Data screen instead of being hard-coded.
 */
export type LookupType =
  | 'MEDICINE_TYPE'
  | 'PACK_TYPE'
  | 'BASE_UNIT'
  | 'GST_SLAB'
  | 'PAYMENT_TERM'
  | 'CUSTOMER_TYPE'
  | 'SALE_PAYMENT_MODE'
  | 'PAYMENT_MODE'
  | 'GENDER'
  | 'STATE';

export type LookupStatus = 'Active' | 'Inactive';

/** One lookup value as GET /api/lookups returns it. */
export interface LookupView {
  id: number;
  type: LookupType;
  value: string;
  sortOrder: number;
  status: LookupStatus;
  /** Built-in value the app relies on: cannot be renamed, deactivated or deleted. */
  isSystem: boolean;
  /** Records that use this value (blocks rename and delete when > 0). */
  inUse: number;
}

/** Body for POST /api/lookups (type is ignored on PUT). */
export interface SaveLookupRequest {
  type: LookupType;
  value: string;
  sortOrder?: number | null;
  status: LookupStatus;
}

/** One lookup type as GET /api/lookups/types returns it. */
export interface LookupTypeInfo {
  type: LookupType;
  label: string;
  /** Values must be a number 0–100 (GST slabs). */
  numeric: boolean;
  maxLength: number;
}
