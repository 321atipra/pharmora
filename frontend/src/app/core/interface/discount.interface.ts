export type DiscountType = 'Percentage' | 'Flat' | 'BuyXGetY';
export type DiscountScope = 'Item' | 'Category' | 'Customer' | 'Bill';
export type DiscountStatus = 'Active' | 'Inactive' | 'Scheduled' | 'Expired';

export interface DiscountRule {
  id: number;
  ruleName: string;
  discountType: DiscountType;
  scope: DiscountScope;
  /** Which medicine / category / customer the rule targets, or 'All' for a Bill-scope rule. */
  targetRef: string;
  /** Percentage (0-100), flat ₹ amount, or the "Y" free-quantity for Buy X Get Y. */
  discountValue: number;
  /** BR-DISC-05 — maximum discount % ceiling applied to the line. */
  maxDiscountPct: number;
  /** Hard cap on the rupee value of the discount (0 = no cap). */
  capAmount: number;
  /** Minimum bill subtotal before the rule becomes eligible. */
  minBillAmount: number;
  validFrom: string;
  validTo: string;
  /** BR-DISC-04 — per-role maximum discount % a user may apply without approval. */
  cashierCapPct: number;
  storeManagerCapPct: number;
  /** BR-DISC-04 — override above the applying role cap needs Store Manager / Owner sign-off. */
  requiresApproval: boolean;
  /** BR-DISC-07 — may this rule stack with another combinable rule on the same line. */
  combinable: boolean;
  /** BR-DISC-05 — target is a DPCO/NLEM price-controlled item; ceiling must be respected. */
  dpcoControlled: boolean;
  priority: number;
  status: DiscountStatus;
  /** True when the rule has been applied to a bill — hard delete is blocked (BR-DISC-09). */
  inUse: boolean;
}

export type CreateDiscountRequest = Omit<DiscountRule, 'id'>;

/** Global per-role discount ceiling maintained in User & Role Management (BR-DISC-04). */
export interface RoleDiscountCap {
  role: string;
  maxDiscountPct: number;
  maxDiscountAmount: number;
  requiresApprovalAbove: boolean;
}
