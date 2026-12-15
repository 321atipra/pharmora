/** Indian mobile number: 10 digits starting 6–9. */
export const PHONE_RULE = /^[6-9]\d{9}$/;

/** GSTIN: 2-digit state code, PAN, entity number, "Z", check character. */
export const GSTIN_RULE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

/** PAN, e.g. ABCDE1234F. */
export const PAN_RULE = /^[A-Z]{5}\d{4}[A-Z]$/;

/** Aadhaar: 12 digits, not starting with 0 or 1. */
export const AADHAAR_RULE = /^[2-9]\d{11}$/;

/** Indian PIN code. */
export const PINCODE_RULE = /^[1-9]\d{5}$/;

/** yyyy-MM-dd. */
export const DATE_RULE = /^\d{4}-\d{2}-\d{2}$/;
