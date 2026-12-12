import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./stock-in-list/stock-in-list.component').then((m) => m.StockInListComponent),
  },
  {
    path: 'create',
    data: { breadcrumb: 'New Stock-In' },
    loadComponent: () =>
      import('./stock-in-form/stock-in-form.component').then((m) => m.StockInFormComponent),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Stock-In' },
    loadComponent: () =>
      import('./stock-in-form/stock-in-form.component').then((m) => m.StockInFormComponent),
  },
] as Routes;
