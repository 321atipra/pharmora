/**
 * Loads the starting data the frontend prototype shows: the admin login,
 * categories with GST, pack sizes and generic names. Safe to run again —
 * existing rows are left as they are.
 *
 *   npm run db:seed
 */
import { PrismaClient, RecordStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  LOOKUP_TYPE_KEYS,
  LOOKUP_TYPES,
  type LookupTypeConfig,
  lookupKey,
} from '../src/lookup/lookup.types';

interface SeedData {
  categories: {
    id: number;
    name: string;
    parentId: number | null;
    gst: number | null;
    status: string;
  }[];
  compositions: { name: string; usedFor: string | null }[];
  packUnits: { packType: string; quantity: number; baseUnit: string }[];
}

const prisma = new PrismaClient();
const data = JSON.parse(
  readFileSync(join(__dirname, 'seed-data.json'), 'utf-8'),
) as SeedData;
/** GST history starts at the beginning of the financial year the data was set up in. */
const GST_FROM = new Date('2025-04-01');

const status = (s: string): RecordStatus =>
  s === 'Inactive' ? RecordStatus.INACTIVE : RecordStatus.ACTIVE;

async function seedAdmin(): Promise<void> {
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password === 'change-me') {
    throw new Error('Set SEED_ADMIN_PASSWORD in backend/.env before seeding.');
  }
  await prisma.user.upsert({
    where: { email: 'admin@pharmora.in' },
    update: {},
    create: {
      name: 'Admin User',
      code: 'PHR-001',
      email: 'admin@pharmora.in',
      phone: '9822012345',
      passwordHash: await bcrypt.hash(password, 10),
    },
  });
}

async function seedCategories(): Promise<void> {
  // prototype id → database id, so sub-categories find their parent
  const ids = new Map<number, number>();
  const ordered = [...data.categories].sort(
    (a, b) => Number(a.parentId !== null) - Number(b.parentId !== null),
  );
  for (const c of ordered) {
    const parentId = c.parentId === null ? null : (ids.get(c.parentId) ?? null);
    const existing = await prisma.category.findFirst({
      where: { name: c.name, parentId },
    });
    const row =
      existing ??
      (await prisma.category.create({
        data: {
          name: c.name,
          parentId,
          status: status(c.status),
          gstRates:
            parentId !== null && c.gst !== null
              ? { create: { rate: c.gst, effectiveFrom: GST_FROM } }
              : undefined,
        },
      }));
    ids.set(c.id, row.id);
  }
}

async function seedPackUnits(): Promise<void> {
  for (const u of data.packUnits) {
    await prisma.packUnit.upsert({
      where: { packType_quantity_baseUnit: u },
      update: {},
      create: u,
    });
  }
}

async function seedCompositions(): Promise<void> {
  for (const c of data.compositions) {
    await prisma.composition.upsert({
      where: { nameKey: c.name.toLowerCase() },
      update: {},
      create: {
        name: c.name,
        nameKey: c.name.toLowerCase(),
        usedFor: c.usedFor,
      },
    });
  }
}

/** Placeholder store details (edit them in Settings); never overwrites saved ones. */
async function seedStore(): Promise<void> {
  await prisma.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      storeName: 'Pharmora Pharmacy',
      drugLicenseNo: 'TO-BE-UPDATED',
      gstin: 'TO-BE-UPDATED',
      address: 'Store address to be updated',
      phone: '9000000000',
      email: 'care@pharmora.in',
      invoicePrefix: 'INV',
      nearExpiryDays: 90,
    },
  });
}

/** Dropdown values for Master Data; adds missing ones, never changes saved ones. */
async function seedLookups(): Promise<void> {
  for (const type of LOOKUP_TYPE_KEYS) {
    const cfg: LookupTypeConfig = LOOKUP_TYPES[type];
    await prisma.lookupValue.createMany({
      data: cfg.defaults.map((value, i) => ({
        type,
        value,
        valueKey: lookupKey(value),
        sortOrder: i + 1,
        isSystem: cfg.system.includes(value),
      })),
      skipDuplicates: true,
    });
    // values the code relies on stay built in even if added by hand earlier
    await prisma.lookupValue.updateMany({
      where: { type, valueKey: { in: cfg.system.map(lookupKey) } },
      data: { isSystem: true, status: 'ACTIVE' },
    });
  }
}

async function main(): Promise<void> {
  await seedAdmin();
  await seedStore();
  await seedLookups();
  await seedCategories();
  await seedPackUnits();
  await seedCompositions();
  const [users, categories, packUnits, compositions, lookups] =
    await Promise.all([
      prisma.user.count(),
      prisma.category.count(),
      prisma.packUnit.count(),
      prisma.composition.count(),
      prisma.lookupValue.count(),
    ]);
  console.log(
    `Seeded: ${users} user, ${categories} categories, ${packUnits} pack sizes, ${compositions} generic names, ${lookups} master data values.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
