export type CategoryScheduleDefault = 'OTC' | 'H' | 'H1' | 'X' | 'Not Set';
export type CategoryStatus = 'Active' | 'Inactive';

/** A GST rate that applies from `effectiveFrom` until the next entry starts. */
export interface GstRate {
  rate: number;
  /** ISO date, yyyy-MM-dd. */
  effectiveFrom: string;
}

export interface Category {
  id: number;
  name: string;
  /** null = top-level Category; a number = Sub-Category belonging to that parent Category. */
  parentId: number | null;
  /** Rate in force today (kept in step with gstHistory for lists). */
  defaultGstSlab: number | null;
  /** Sub-categories: every GST rate with the date it starts (oldest first). */
  gstHistory?: GstRate[];
  /** Short code used in reports, e.g. ANLG (top-level categories). */
  code?: string;
  description?: string;
  status: CategoryStatus;
  /** Number of medicines assigned to this node (blocks hard delete when > 0 — BR-CAT-03). */
  medicineCount: number;
}

export type CreateCategoryRequest = Omit<Category, 'id' | 'medicineCount'>;
