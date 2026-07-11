/**
 * Customer domain constants (TS-08 / ARCH-07).
 * Values are verbatim copies of the `CustomerType` union in
 * `core/interface/customer.interface.ts` and the customer option arrays.
 * Statuses (Active / Inactive) are reused from `StatusConstant`.
 */
export enum CustomerTypeEnum {
  WALK_IN = 'Walk-in',
  REGISTERED = 'Registered',
  CREDIT = 'Credit',
}
