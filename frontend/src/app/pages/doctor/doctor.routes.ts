import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./doctor-list/doctor-list.component').then(
        (m) => m.DoctorListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Add Doctor' },
    loadComponent: () =>
      import('./doctor-form/doctor-form.component').then(
        (m) => m.DoctorFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Doctor' },
    loadComponent: () =>
      import('./doctor-form/doctor-form.component').then(
        (m) => m.DoctorFormComponent,
      ),
  },
] as Routes;
