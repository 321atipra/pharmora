import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./medicine-list/medicine-list.component').then(
        (m) => m.MedicineListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Add Medicine' },
    loadComponent: () =>
      import('./medicine-form/medicine-form.component').then(
        (m) => m.MedicineFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Medicine' },
    loadComponent: () =>
      import('./medicine-form/medicine-form.component').then(
        (m) => m.MedicineFormComponent,
      ),
  },
] as Routes;
