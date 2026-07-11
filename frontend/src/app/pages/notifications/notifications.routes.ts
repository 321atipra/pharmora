import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./alert-center/alert-center.component').then(
        (m) => m.AlertCenterComponent,
      ),
  },
] as Routes;
