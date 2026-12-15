import { Prisma } from '@prisma/client';

/** Rounds to paise. */
export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Decimal column → number for API responses. */
export const num = (d: Prisma.Decimal | number | null | undefined): number =>
  d === null || d === undefined ? 0 : typeof d === 'number' ? d : d.toNumber();

/** number → Decimal column value. */
export const dec = (n: number): Prisma.Decimal => new Prisma.Decimal(round2(n));
