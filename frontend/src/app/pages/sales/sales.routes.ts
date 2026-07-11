import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./invoice-list/invoice-list.component').then(
        (m) => m.InvoiceListComponent,
      ),
  },
  {
    path: 'pos',
    data: { breadcrumb: 'POS Billing' },
    loadComponent: () =>
      import('./pos-billing/pos-billing.component').then(
        (m) => m.PosBillingComponent,
      ),
  },
  {
    path: 'view/:id',
    data: { breadcrumb: 'Invoice' },
    loadComponent: () =>
      import('./pos-billing/pos-billing.component').then(
        (m) => m.PosBillingComponent,
      ),
  },
] as Routes;
