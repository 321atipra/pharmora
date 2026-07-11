import { Injectable, signal } from '@angular/core';
import { GenerateReportRequest, Report } from '../interface/report.interface';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly _items = signal<Report[]>([
    {
      id: 1,
      name: 'Daily Sales Summary',
      category: 'Sales',
      description:
        'Day-wise summary of invoices, collections and payment modes.',
      lastGenerated: '2026-07-08',
      format: 'PDF',
    },
    {
      id: 2,
      name: 'Monthly Purchase Report',
      category: 'Purchase',
      description:
        'Supplier-wise purchase orders, GRNs and payables for the month.',
      lastGenerated: '2026-07-01',
      format: 'Excel',
    },
    {
      id: 3,
      name: 'Stock Valuation',
      category: 'Inventory',
      description:
        'Batch-wise closing stock valued at cost and MRP across branches.',
      lastGenerated: '2026-07-07',
      format: 'Excel',
    },
    {
      id: 4,
      name: 'Low Stock / Reorder',
      category: 'Inventory',
      description:
        'Items at or below reorder level with suggested reorder quantities.',
      lastGenerated: '2026-07-09',
      format: 'PDF',
    },
    {
      id: 5,
      name: 'Expiry Report',
      category: 'Inventory',
      description: 'Near-expiry and expired batches with saleable stock value.',
      lastGenerated: '2026-07-06',
      format: 'CSV',
    },
    {
      id: 6,
      name: 'GSTR-1 Summary',
      category: 'GST',
      description:
        'Outward supplies summary for GSTR-1 filing, rate-wise and B2B/B2C.',
      lastGenerated: '2026-07-01',
      format: 'Excel',
    },
    {
      id: 7,
      name: 'Profit & Loss',
      category: 'Financial',
      description:
        'Revenue, cost of goods sold, expenses and net profit for the period.',
      lastGenerated: '2026-06-30',
      format: 'PDF',
    },
    {
      id: 8,
      name: 'Supplier Outstanding',
      category: 'Financial',
      description: 'Supplier-wise outstanding payables with ageing buckets.',
      lastGenerated: '2026-07-05',
      format: 'PDF',
    },
  ]);

  getAll(): Report[] {
    return this._items();
  }

  getById(id: number): Report | undefined {
    return this._items().find((i) => i.id === id);
  }

  /**
   * Prototype stub — a real backend would queue the report and stream the file.
   * Here it only stamps the last-generated date on the matching definition.
   */
  generate(payload: GenerateReportRequest): void {
    const today = new Date().toISOString().slice(0, 10);
    this._items.update((items) =>
      items.map((i) =>
        i.name === payload.reportType
          ? { ...i, lastGenerated: today, format: payload.format }
          : i,
      ),
    );
  }
}
