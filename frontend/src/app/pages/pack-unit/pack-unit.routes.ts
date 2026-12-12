import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./pack-unit-list/pack-unit-list.component').then(
        (m) => m.PackUnitListComponent,
      ),
  },
] as Routes;
