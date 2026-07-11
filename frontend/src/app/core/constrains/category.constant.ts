/**
 * Category domain constants (TS-08 / ARCH-07).
 * Values are verbatim copies of the `CategoryScheduleDefault` union in
 * `core/interface/category.interface.ts` and the category option arrays.
 * Statuses (Active / Inactive) are reused from `StatusConstant`.
 */
export enum CategoryScheduleType {
  NOT_SET = 'Not Set',
  OTC = 'OTC',
  H = 'H',
  H1 = 'H1',
  X = 'X',
}
