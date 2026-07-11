import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./audit-list/audit-list.component').then(
        (m) => m.AuditListComponent,
      ),
  },
] as Routes;
