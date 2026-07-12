import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./purchase-list/purchase-list.component').then(
        (m) => m.PurchaseListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Create Purchase Order' },
    loadComponent: () =>
      import('./purchase-form/purchase-form.component').then(
        (m) => m.PurchaseFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Purchase Order' },
    loadComponent: () =>
      import('./purchase-form/purchase-form.component').then(
        (m) => m.PurchaseFormComponent,
      ),
  },
  {
    path: 'grn',
    data: { breadcrumb: 'Goods Receipt' },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./grn-entry/grn-entry.component').then(
            (m) => m.GrnEntryComponent,
          ),
      },
      {
        path: ':id',
        data: { breadcrumb: 'Goods Receipt' },
        loadComponent: () =>
          import('./grn-entry/grn-entry.component').then(
            (m) => m.GrnEntryComponent,
          ),
      },
    ],
  },
  {
    path: 'invoice',
    data: { breadcrumb: 'Invoice & 3-Way Match' },
    loadComponent: () =>
      import('./purchase-invoice/purchase-invoice.component').then(
        (m) => m.PurchaseInvoiceComponent,
      ),
  },
] as Routes;
