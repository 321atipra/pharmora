import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./batch-list/batch-list.component').then(
        (m) => m.BatchListComponent,
      ),
  },
] as Routes;
