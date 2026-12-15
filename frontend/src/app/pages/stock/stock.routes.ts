import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./stock-list/stock-list.component').then(
        (m) => m.StockListComponent,
      ),
  },
] as Routes;
