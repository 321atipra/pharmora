/** yyyy-MM-dd of a DATE column (Prisma returns it at UTC midnight). */
export const isoDate = (d: Date): string => d.toISOString().slice(0, 10);

/** Same, allowing an empty column. */
export const isoDateOrNull = (d: Date | null | undefined): string | null =>
  d ? isoDate(d) : null;

/** Today's local date as yyyy-MM-dd. */
export const today = (): string => {
  const now = new Date();
  return isoDate(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())),
  );
};

/** yyyy-MM-dd → value for a DATE column. */
export const toDate = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

/** Whole days from today to a date (negative when it has passed). */
export const daysUntil = (d: Date): number =>
  Math.round((d.getTime() - toDate(today()).getTime()) / 86_400_000);
