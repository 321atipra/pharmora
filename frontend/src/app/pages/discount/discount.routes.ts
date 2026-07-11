import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./discount-list/discount-list.component').then(
        (m) => m.DiscountListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Add Discount Rule' },
    loadComponent: () =>
      import('./discount-form/discount-form.component').then(
        (m) => m.DiscountFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Discount Rule' },
    loadComponent: () =>
      import('./discount-form/discount-form.component').then(
        (m) => m.DiscountFormComponent,
      ),
  },
] as Routes;
