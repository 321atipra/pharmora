import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./supplier-list/supplier-list.component').then(
        (m) => m.SupplierListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Add Supplier' },
    loadComponent: () =>
      import('./supplier-form/supplier-form.component').then(
        (m) => m.SupplierFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Supplier' },
    loadComponent: () =>
      import('./supplier-form/supplier-form.component').then(
        (m) => m.SupplierFormComponent,
      ),
  },
  {
    path: 'ledger',
    data: { breadcrumb: 'Supplier Ledger' },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./supplier-ledger/supplier-ledger.component').then(
            (m) => m.SupplierLedgerComponent,
          ),
      },
      {
        path: ':id',
        data: { breadcrumb: 'Supplier Ledger' },
        loadComponent: () =>
          import('./supplier-ledger/supplier-ledger.component').then(
            (m) => m.SupplierLedgerComponent,
          ),
      },
    ],
  },
] as Routes;
