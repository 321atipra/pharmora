export type CompositionStatus = 'Active' | 'Inactive';

/** A generic name / active ingredient offered in the medicine Composition picker. */
export interface Composition {
  id: number;
  name: string;
  /** Optional note on what it treats, e.g. "Fever, pain". */
  usedFor?: string;
  status: CompositionStatus;
}

export type SaveCompositionRequest = Omit<Composition, 'id'>;
