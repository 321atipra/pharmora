import { Prisma } from '@prisma/client';

/**
 * Next document number, e.g. "INV-2026-0001". The counter row is bumped with
 * a single UPSERT … RETURNING, so two requests can never get the same number.
 * Call it inside the transaction that saves the document.
 */
export async function nextNumber(
  tx: Prisma.TransactionClient,
  prefix: string,
  date: string,
): Promise<string> {
  const year = date.slice(0, 4);
  const key = `${prefix}-${year}`;
  const rows = await tx.$queryRaw<{ last_value: number }[]>`
    INSERT INTO document_sequences (key, last_value) VALUES (${key}, 1)
    ON CONFLICT (key) DO UPDATE SET last_value = document_sequences.last_value + 1
    RETURNING last_value`;
  return `${key}-${String(rows[0].last_value).padStart(4, '0')}`;
}
