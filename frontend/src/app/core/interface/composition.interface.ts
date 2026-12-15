export type CompositionStatus = 'Active' | 'Inactive';

/** A generic name / active ingredient offered in the medicine Composition picker. */
export interface Composition {
  id: number;
  name: string;
  /** Optional note on what it treats, e.g. "Fever, pain". */
  usedFor?: string;
  status: CompositionStatus;
  /** Medicines that use this name (from the API; blocks rename / delete when > 0). */
  medicineCount: number;
}

export type SaveCompositionRequest = Omit<Composition, 'id' | 'medicineCount'>;
