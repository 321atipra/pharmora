import { Injectable, signal } from '@angular/core';
import { Batch, BatchStatus, ReceiveBatchRequest } from '../interface/batch.interface';

/**
 * Deterministic "today" reference for the prototype (2026-07-09).
 * Mock expiry dates are seeded around mid-2026 so the Near-Expiry / Expired
 * buckets stay populated regardless of the real wall-clock date.
 */
export const TODAY_REF = new Date(2026, 6, 9);

/** Default near-expiry threshold in days (BR-EXP-01 — 90/60/30 tiers). */
export const NEAR_EXPIRY_DAYS = 90;

const MS_PER_DAY = 86_400_000;

/** Whole days from TODAY_REF to the given expiry date (negative = expired). */
export function daysToExpiry(expiryIso: string): number {
  const expiry = new Date(expiryIso);
  expiry.setHours(0, 0, 0, 0);
  const today = new Date(TODAY_REF);
  today.setHours(0, 0, 0, 0);
  return Math.round((expiry.getTime() - today.getTime()) / MS_PER_DAY);
}

@Injectable({ providedIn: 'root' })
export class BatchService {
  // Seeded so FEFO/near-expiry/expired buckets are all represented against
  // the fixed 2026-07-09 reference date. Statuses are pre-derived from expiry.
  private readonly _items = signal<Batch[]>([
    {
      id: 1,
      medicineId: 1,
      medicineName: 'Dolo 650',
      packUnitId: 2,
      packLabel: 'Strip of 15 Tablets',
      batchNo: 'DOLO-2405',
      mfgDate: '2024-05-01',
      expiryDate: '2027-03-31',
      mrp: 32.5,
      costPrice: 22,
      qtyOnHand: 480,
      supplierName: 'MedPlus Distributors',
      grnNumber: 'GRN-2026-0480',
      status: 'Active',
    },
    {
      id: 2,
      medicineId: 1,
      medicineName: 'Dolo 650',
      packUnitId: 2,
      packLabel: 'Strip of 15 Tablets',
      batchNo: 'DOLO-2312',
      mfgDate: '2023-12-01',
      expiryDate: '2026-08-31',
      mrp: 32.5,
      costPrice: 22,
      qtyOnHand: 120,
      supplierName: 'MedPlus Distributors',
      grnNumber: 'GRN-2026-0455',
      status: 'Near Expiry',
    },
    {
      id: 3,
      medicineId: 2,
      medicineName: 'Mox 500',
      packUnitId: 4,
      packLabel: 'Strip of 10 Capsules',
      batchNo: 'MOX-2408',
      mfgDate: '2024-08-01',
      expiryDate: '2026-09-15',
      mrp: 68,
      costPrice: 48,
      qtyOnHand: 90,
      supplierName: 'Sun Distributors',
      grnNumber: 'GRN-2026-0466',
      status: 'Near Expiry',
    },
    {
      id: 4,
      medicineId: 2,
      medicineName: 'Mox 500',
      packUnitId: 4,
      packLabel: 'Strip of 10 Capsules',
      batchNo: 'MOX-2401',
      mfgDate: '2024-01-01',
      expiryDate: '2026-06-30',
      mrp: 68,
      costPrice: 48,
      qtyOnHand: 40,
      supplierName: 'Sun Distributors',
      grnNumber: 'GRN-2026-0402',
      status: 'Expired',
    },
    {
      id: 5,
      medicineId: 3,
      medicineName: 'Azithral 250',
      packUnitId: 15,
      packLabel: 'Strip of 6 Tablets',
      batchNo: 'AZI-2405',
      mfgDate: '2024-05-01',
      expiryDate: '2027-11-30',
      mrp: 118.5,
      costPrice: 82,
      qtyOnHand: 150,
      supplierName: 'Apollo Pharmacy Supply',
      grnNumber: 'GRN-2026-0470',
      status: 'Active',
    },
    {
      id: 6,
      medicineId: 4,
      medicineName: 'Pan 40',
      packUnitId: 2,
      packLabel: 'Strip of 15 Tablets',
      batchNo: 'PAN40-A21',
      mfgDate: '2024-08-01',
      expiryDate: '2027-08-31',
      mrp: 96,
      costPrice: 66,
      qtyOnHand: 130,
      supplierName: 'Cipla Wholesale Depot',
      grnNumber: 'GRN-2026-0501',
      status: 'Active',
    },
    {
      id: 7,
      medicineId: 4,
      medicineName: 'Pan 40',
      packUnitId: 2,
      packLabel: 'Strip of 15 Tablets',
      batchNo: 'PAN40-OLD',
      mfgDate: '2023-07-01',
      expiryDate: '2026-07-05',
      mrp: 96,
      costPrice: 66,
      qtyOnHand: 25,
      supplierName: 'Cipla Wholesale Depot',
      grnNumber: 'GRN-2026-0410',
      status: 'Expired',
    },
    {
      id: 8,
      medicineId: 6,
      medicineName: 'Glycomet 500',
      packUnitId: 16,
      packLabel: 'Strip of 20 Tablets',
      batchNo: 'GLY500-B14',
      mfgDate: '2024-11-01',
      expiryDate: '2027-11-30',
      mrp: 24.5,
      costPrice: 16,
      qtyOnHand: 354,
      supplierName: 'Cipla Wholesale Depot',
      grnNumber: 'GRN-2026-0501',
      status: 'Active',
    },
    {
      id: 9,
      medicineId: 7,
      medicineName: 'Lantus',
      packUnitId: 10,
      packLabel: 'Vial of 10 ml',
      batchNo: 'LAN-2406',
      mfgDate: '2024-06-01',
      expiryDate: '2026-10-05',
      mrp: 852,
      costPrice: 640,
      qtyOnHand: 45,
      supplierName: 'Apollo Pharmacy Supply',
      grnNumber: 'GRN-2026-0472',
      status: 'Near Expiry',
    },
    {
      id: 10,
      medicineId: 8,
      medicineName: 'Uprise D3',
      packUnitId: 17,
      packLabel: 'Box of 4 Units',
      batchNo: 'UPD3-2312',
      mfgDate: '2023-12-01',
      expiryDate: '2026-08-20',
      mrp: 132,
      costPrice: 92,
      qtyOnHand: 60,
      supplierName: 'MedPlus Distributors',
      grnNumber: 'GRN-2026-0458',
      status: 'Near Expiry',
    },
    {
      id: 11,
      medicineId: 9,
      medicineName: 'Alprax 0.5',
      packUnitId: 2,
      packLabel: 'Strip of 15 Tablets',
      batchNo: 'ALP-2402',
      mfgDate: '2024-02-01',
      expiryDate: '2026-05-31',
      mrp: 54,
      costPrice: 38,
      qtyOnHand: 30,
      supplierName: 'Apollo Pharmacy Supply',
      grnNumber: 'GRN-2026-0395',
      status: 'Expired',
    },
    {
      id: 12,
      medicineId: 5,
      medicineName: 'Cetzine',
      packUnitId: 1,
      packLabel: 'Strip of 10 Tablets',
      batchNo: 'CET-2404',
      mfgDate: '2024-04-01',
      expiryDate: '2027-02-28',
      mrp: 28,
      costPrice: 18,
      qtyOnHand: 200,
      supplierName: 'Sun Distributors',
      grnNumber: 'GRN-2026-0467',
      status: 'Active',
    },
    {
      id: 13,
      medicineId: 10,
      medicineName: 'Electral',
      packUnitId: 11,
      packLabel: 'Sachet of 1 Units',
      batchNo: 'ELE-2405',
      mfgDate: '2024-05-01',
      expiryDate: '2028-01-31',
      mrp: 22,
      costPrice: 15,
      qtyOnHand: 500,
      supplierName: 'MedPlus Distributors',
      grnNumber: 'GRN-2026-0471',
      status: 'Active',
    },
    {
      id: 14,
      medicineId: 3,
      medicineName: 'Azithral 250',
      packUnitId: 15,
      packLabel: 'Strip of 6 Tablets',
      batchNo: 'AZI-RECALL',
      mfgDate: '2024-03-01',
      expiryDate: '2027-06-30',
      mrp: 118.5,
      costPrice: 82,
      qtyOnHand: 60,
      supplierName: 'Apollo Pharmacy Supply',
      grnNumber: 'GRN-2026-0431',
      status: 'Blocked',
      blockReason: 'Manufacturer recall — quality hold.',
    },
  ]);

  /** FEFO order — earliest expiry first (BR-BAT-04). */
  getAll(): Batch[] {
    return [...this._items()].sort(
      (a, b) =>
        new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime(),
    );
  }

  getById(id: number): Batch | undefined {
    return this._items().find((b) => b.id === id);
  }

  /** Batches available for sale — active/near-expiry with stock on hand. */
  getSellable(): Batch[] {
    return this.getAll().filter(
      (b) =>
        (b.status === 'Active' || b.status === 'Near Expiry') &&
        b.qtyOnHand > 0,
    );
  }

  /** Batches for a given medicine (batch picker in Stock Adjustment). */
  getByMedicine(medicineId: number): Batch[] {
    return this.getAll().filter((b) => b.medicineId === medicineId);
  }

  /** REQ-BAT-04 — manually block a batch with a mandatory reason. */
  block(id: number, reason: string): void {
    this._items.update((items) =>
      items.map((b) =>
        b.id === id ? { ...b, status: 'Blocked', blockReason: reason } : b,
      ),
    );
  }

  unblock(id: number): void {
    this._items.update((items) =>
      items.map((b) => {
        if (b.id !== id) return b;
        const status = daysToExpiry(b.expiryDate) < 0 ? 'Expired' : 'Active';
        return { ...b, status, blockReason: undefined };
      }),
    );
  }

  /** Batches of a medicine with this batch number (any pack / expiry / MRP). */
  findByBatchNo(medicineId: number, batchNo: string): Batch[] {
    const no = batchNo.trim().toLowerCase();
    return this._items().filter(
      (b) => b.medicineId === medicineId && b.batchNo.toLowerCase() === no,
    );
  }

  /** Sellable quantity (packs) of a medicine, optionally for one pack size. */
  stockOf(medicineId: number, packUnitId?: number): number {
    return this.getByMedicine(medicineId)
      .filter((b) => b.status === 'Active' || b.status === 'Near Expiry')
      .filter((b) => packUnitId === undefined || b.packUnitId === undefined || b.packUnitId === packUnitId)
      .reduce((sum, b) => sum + b.qtyOnHand, 0);
  }

  /**
   * BRD 7.1 — add received stock. An existing batch is reused only when the
   * medicine, pack, batch number, expiry and MRP all match; otherwise a new
   * batch is created (existing batch details are never overwritten).
   */
  receive(r: ReceiveBatchRequest): void {
    const match = this._items().find(
      (b) =>
        b.medicineId === r.medicineId &&
        (b.packUnitId ?? r.packUnitId) === r.packUnitId &&
        b.batchNo.toLowerCase() === r.batchNo.trim().toLowerCase() &&
        b.expiryDate === r.expiryDate &&
        b.mrp === r.mrp &&
        b.status !== 'Written Off',
    );
    if (match) {
      const qty = match.qtyOnHand + r.qty;
      const cost = qty > 0 ? (match.qtyOnHand * match.costPrice + r.qty * r.costPrice) / qty : r.costPrice;
      this._items.update((items) =>
        items.map((b) =>
          b.id === match.id
            ? {
                ...b,
                qtyOnHand: qty,
                costPrice: Math.round(cost * 100) / 100,
                supplierName: r.supplierName,
                grnNumber: r.grnNumber,
                barcode: b.barcode || r.barcode,
                rack: r.rack || b.rack,
              }
            : b,
        ),
      );
      return;
    }
    const id = Math.max(0, ...this._items().map((b) => b.id)) + 1;
    const days = daysToExpiry(r.expiryDate);
    const status: BatchStatus = days < 0 ? 'Expired' : days <= NEAR_EXPIRY_DAYS ? 'Near Expiry' : 'Active';
    this._items.update((items) => [
      ...items,
      {
        id,
        medicineId: r.medicineId,
        medicineName: r.medicineName,
        packUnitId: r.packUnitId,
        packLabel: r.packLabel,
        batchNo: r.batchNo.trim(),
        mfgDate: r.mfgDate,
        expiryDate: r.expiryDate,
        mrp: r.mrp,
        sellingPrice: r.sellingPrice,
        costPrice: r.costPrice,
        qtyOnHand: r.qty,
        supplierName: r.supplierName,
        grnNumber: r.grnNumber,
        barcode: r.barcode,
        rack: r.rack,
        status,
      },
    ]);
  }

  /** A sale takes packs off a batch (never below zero). */
  issue(id: number, qty: number): void {
    this._items.update((items) =>
      items.map((b) => (b.id === id ? { ...b, qtyOnHand: Math.max(0, b.qtyOnHand - qty) } : b)),
    );
  }

  /** REQ-EXP-08 — write off unreturnable expired stock (loss provisioning). */
  writeOff(id: number): void {
    this._items.update((items) =>
      items.map((b) =>
        b.id === id ? { ...b, status: 'Written Off', qtyOnHand: 0 } : b,
      ),
    );
  }
}
