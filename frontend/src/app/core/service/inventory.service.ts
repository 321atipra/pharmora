import { inject, Injectable, signal } from '@angular/core';
import { StockLedgerEntry } from '../interface/inventory.interface';
import { MedicineService } from './medicine.service';
import { BatchService } from './batch.service';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly medicineService = inject(MedicineService);
  private readonly batchService = inject(BatchService);

  // Raw immutable movements (BR-INV-02). Running balance is computed on read
  // per medicine+batch so the ledger always reflects seed order deterministically.
  private readonly _rawLedger = signal<Omit<StockLedgerEntry, 'balance'>[]>([
    {
      id: 1,
      date: '2026-06-14',
      medicineId: 1,
      medicineName: 'Dolo 650',
      batchNo: 'DOLO-2405',
      movementType: 'Opening',
      refNo: 'OPEN-2026',
      inQty: 500,
      outQty: 0,
      value: 500 * 22,
    },
    {
      id: 2,
      date: '2026-06-20',
      medicineId: 1,
      medicineName: 'Dolo 650',
      batchNo: 'DOLO-2405',
      movementType: 'Sale',
      refNo: 'INV-2026-1001',
      inQty: 0,
      outQty: 25,
      value: 25 * 22,
    },
    {
      id: 3,
      date: '2026-06-27',
      medicineId: 1,
      medicineName: 'Dolo 650',
      batchNo: 'DOLO-2405',
      movementType: 'Sales Return',
      refNo: 'CN-2026-0004',
      inQty: 5,
      outQty: 0,
      value: 5 * 22,
    },
    {
      id: 4,
      date: '2026-05-10',
      medicineId: 2,
      medicineName: 'Mox 500',
      batchNo: 'MOX-2401',
      movementType: 'Purchase',
      refNo: 'GRN-2026-0402',
      inQty: 60,
      outQty: 0,
      value: 60 * 48,
    },
    {
      id: 5,
      date: '2026-06-15',
      medicineId: 2,
      medicineName: 'Mox 500',
      batchNo: 'MOX-2401',
      movementType: 'Sale',
      refNo: 'INV-2026-1012',
      inQty: 0,
      outQty: 20,
      value: 20 * 48,
    },
    {
      id: 6,
      date: '2026-06-14',
      medicineId: 4,
      medicineName: 'Pan 40',
      batchNo: 'PAN40-A21',
      movementType: 'Purchase',
      refNo: 'GRN-2026-0501',
      inQty: 130,
      outQty: 0,
      value: 130 * 66,
    },
    {
      id: 7,
      date: '2026-06-28',
      medicineId: 4,
      medicineName: 'Pan 40',
      batchNo: 'PAN40-OLD',
      movementType: 'Purchase Return',
      refNo: 'PR-2026-0007',
      inQty: 0,
      outQty: 15,
      value: 15 * 66,
    },
    {
      id: 8,
      date: '2026-06-14',
      medicineId: 6,
      medicineName: 'Glycomet 500',
      batchNo: 'GLY500-B14',
      movementType: 'Purchase',
      refNo: 'GRN-2026-0501',
      inQty: 360,
      outQty: 0,
      value: 360 * 16,
    },
    {
      id: 9,
      date: '2026-07-02',
      medicineId: 6,
      medicineName: 'Glycomet 500',
      batchNo: 'GLY500-B14',
      movementType: 'Adjustment',
      refNo: 'ADJ-2026-0001',
      inQty: 0,
      outQty: 6,
      value: 6 * 16,
    },
    {
      id: 10,
      date: '2026-06-22',
      medicineId: 7,
      medicineName: 'Lantus',
      batchNo: 'LAN-2406',
      movementType: 'Purchase',
      refNo: 'GRN-2026-0472',
      inQty: 50,
      outQty: 0,
      value: 50 * 640,
    },
    {
      id: 11,
      date: '2026-07-01',
      medicineId: 7,
      medicineName: 'Lantus',
      batchNo: 'LAN-2406',
      movementType: 'Sale',
      refNo: 'INV-2026-1050',
      inQty: 0,
      outQty: 5,
      value: 5 * 640,
    },
    {
      id: 12,
      date: '2026-06-30',
      medicineId: 8,
      medicineName: 'Uprise D3',
      batchNo: 'UPD3-2312',
      movementType: 'Opening',
      refNo: 'OPEN-2026',
      inQty: 60,
      outQty: 0,
      value: 60 * 92,
    },
    {
      id: 13,
      date: '2026-07-03',
      medicineId: 9,
      medicineName: 'Alprax 0.5',
      batchNo: 'ALP-2402',
      movementType: 'Adjustment',
      refNo: 'ADJ-2026-0002',
      inQty: 0,
      outQty: 10,
      value: 10 * 38,
    },
    {
      id: 14,
      date: '2026-06-14',
      medicineId: 5,
      medicineName: 'Cetzine',
      batchNo: 'CET-2404',
      movementType: 'Opening',
      refNo: 'OPEN-2026',
      inQty: 200,
      outQty: 0,
      value: 200 * 18,
    },
  ]);

  // ── Stock Ledger (SCR-INV-001) ──────────────────────────
  /** Ledger sorted chronologically with a running per-batch balance. */
  getLedger(): StockLedgerEntry[] {
    const running = new Map<string, number>();
    return [...this._rawLedger()]
      .sort(
        (a, b) =>
          new Date(a.date).getTime() - new Date(b.date).getTime() ||
          a.id - b.id,
      )
      .map((e) => {
        const key = `${e.medicineId}|${e.batchNo}`;
        const balance = (running.get(key) ?? 0) + e.inQty - e.outQty;
        running.set(key, balance);
        return { ...e, balance };
      });
  }

  /** Record a stock movement (e.g. a posted Stock-In) — entries are never edited. */
  addMovement(entry: Omit<StockLedgerEntry, 'id' | 'balance'>): void {
    const id = Math.max(0, ...this._rawLedger().map((e) => e.id)) + 1;
    this._rawLedger.update((list) => [...list, { ...entry, id }]);
  }

  // ── Valuation summary cards (SCR-INV-001) ───────────────
  /** BR-INV-05 — stock value at purchase cost across live batches. */
  totalStockValue(): number {
    return this.batchService
      .getAll()
      .filter((b) => b.status !== 'Written Off')
      .reduce((sum, b) => sum + b.qtyOnHand * b.costPrice, 0);
  }

  totalSkus(): number {
    return new Set(
      this.batchService
        .getAll()
        .filter((b) => b.qtyOnHand > 0)
        .map((b) => b.medicineId),
    ).size;
  }

  /** Sellable quantity per medicine (active + near-expiry batches only). */
  private sellableQty(medicineId: number): number {
    return this.batchService
      .getByMedicine(medicineId)
      .filter((b) => b.status === 'Active' || b.status === 'Near Expiry')
      .reduce((sum, b) => sum + b.qtyOnHand, 0);
  }

  /** BR-INV-08 — medicines below their reorder level. */
  lowStockCount(): number {
    return this.medicineService
      .getAll()
      .filter((m) => m.status === 'Active')
      .filter((m) => {
        const qty = this.sellableQty(m.id);
        return qty > 0 && qty < m.reorderLevel;
      }).length;
  }

  outOfStockCount(): number {
    return this.medicineService
      .getAll()
      .filter((m) => m.status === 'Active')
      .filter((m) => this.sellableQty(m.id) === 0).length;
  }
}
