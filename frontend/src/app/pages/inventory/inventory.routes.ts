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
] as Routes;
