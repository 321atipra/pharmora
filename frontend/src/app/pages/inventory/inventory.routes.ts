import { Routes } from '@angular/router';

export default [
  {
    path: '',
    data: { breadcrumb: 'Stock Ledger' },
    loadComponent: () =>
      import('./stock-ledger/stock-ledger.component').then(
        (m) => m.StockLedgerComponent,
      ),
  },
  {
    path: 'adjustment',
    data: { breadcrumb: 'Stock Adjustment' },
    loadComponent: () =>
      import('./stock-adjustment/stock-adjustment.component').then(
        (m) => m.StockAdjustmentComponent,
      ),
  },
  {
    path: 'count',
    data: { breadcrumb: 'Physical Stock Count' },
    loadComponent: () =>
      import('./physical-count/physical-count.component').then(
        (m) => m.PhysicalCountComponent,
      ),
  },
] as Routes;
