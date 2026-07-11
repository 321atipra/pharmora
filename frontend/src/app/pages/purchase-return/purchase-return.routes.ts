import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./purchase-return-list/purchase-return-list.component').then(
        (m) => m.PurchaseReturnListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Create Purchase Return' },
    loadComponent: () =>
      import('./purchase-return-form/purchase-return-form.component').then(
        (m) => m.PurchaseReturnFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Purchase Return' },
    loadComponent: () =>
      import('./purchase-return-form/purchase-return-form.component').then(
        (m) => m.PurchaseReturnFormComponent,
      ),
  },
] as Routes;
