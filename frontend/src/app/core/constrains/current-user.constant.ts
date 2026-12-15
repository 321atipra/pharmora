/**
 * The signed-in user shown in the user menu, drawers and My Profile pop-up.
 * Mock values until a user service exists — change them here only.
 */
export const CURRENT_USER = {
  name: 'Admin User',
  code: 'PHR-001',
  email: 'admin@pharmora.in',
  phone: '9822012345',
} as const;

/** "Admin User" → "AU". */
export function userInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts.at(-1)!.charAt(0)).toUpperCase();
}
