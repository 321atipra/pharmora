export type CategoryScheduleDefault = 'OTC' | 'H' | 'H1' | 'X' | 'Not Set';
export type CategoryStatus = 'Active' | 'Inactive';

export interface Category {
  id: number;
  name: string;
  /** null = top-level Category; a number = Sub-Category belonging to that parent Category. */
  parentId: number | null;
  defaultGstSlab: number | null;
  defaultScheduleType: CategoryScheduleDefault;
  status: CategoryStatus;
  /** Number of medicines assigned to this node (blocks hard delete when > 0 — BR-CAT-03). */
  medicineCount: number;
}

export type CreateCategoryRequest = Omit<Category, 'id' | 'medicineCount'>;
