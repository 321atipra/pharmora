import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./customer-list/customer-list.component').then(
        (m) => m.CustomerListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Add Customer' },
    loadComponent: () =>
      import('./customer-form/customer-form.component').then(
        (m) => m.CustomerFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Customer' },
    loadComponent: () =>
      import('./customer-form/customer-form.component').then(
        (m) => m.CustomerFormComponent,
      ),
  },
] as Routes;
