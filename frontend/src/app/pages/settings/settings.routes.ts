import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./settings-list/settings-list.component').then(
        (m) => m.SettingsListComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Settings' },
    loadComponent: () =>
      import('./settings-form/settings-form.component').then(
        (m) => m.SettingsFormComponent,
      ),
  },
] as Routes;
