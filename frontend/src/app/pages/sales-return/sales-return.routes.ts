import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./sales-return-list/sales-return-list.component').then(
        (m) => m.SalesReturnListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Create Sales Return' },
    loadComponent: () =>
      import('./sales-return-form/sales-return-form.component').then(
        (m) => m.SalesReturnFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Sales Return' },
    loadComponent: () =>
      import('./sales-return-form/sales-return-form.component').then(
        (m) => m.SalesReturnFormComponent,
      ),
  },
] as Routes;
