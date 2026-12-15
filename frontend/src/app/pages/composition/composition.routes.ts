import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./composition-list/composition-list.component').then(
        (m) => m.CompositionListComponent,
      ),
  },
] as Routes;
