import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./category-manager/category-manager.component').then(
        (m) => m.CategoryManagerComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Add Category' },
    loadComponent: () =>
      import('./category-form/category-form.component').then(
        (m) => m.CategoryFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Category' },
    loadComponent: () =>
      import('./category-form/category-form.component').then(
        (m) => m.CategoryFormComponent,
      ),
  },
] as Routes;
