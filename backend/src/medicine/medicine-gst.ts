import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { currentGst } from '../category/category.service';
import { today } from '../common/dates';

type Db = Prisma.TransactionClient;

/**
 * GST rate of each medicine on a date, taken from its sub-category.
 * Fails when a medicine is missing or its sub-category has no rate yet.
 */
export async function gstRatesFor(
  db: Db,
  medicineIds: number[],
  on = today(),
): Promise<Map<number, number>> {
  const ids = [...new Set(medicineIds)];
  const meds = await db.medicine.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      brandName: true,
      subCategory: {
        select: { gstRates: { orderBy: { effectiveFrom: 'asc' } } },
      },
    },
  });
  const map = new Map<number, number>();
  for (const m of meds) {
    const rate = currentGst(m.subCategory.gstRates, on);
    if (rate === null) {
      throw new BadRequestException(
        `No GST rate is set for ${m.brandName} on ${on}.`,
      );
    }
    map.set(m.id, rate);
  }
  const missing = ids.filter((id) => !map.has(id));
  if (missing.length) {
    throw new BadRequestException(`Medicine not found: ${missing.join(', ')}.`);
  }
  return map;
}
