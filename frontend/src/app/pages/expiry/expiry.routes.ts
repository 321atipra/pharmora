import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./expiry-list/expiry-list.component').then(
        (m) => m.ExpiryListComponent,
      ),
  },
] as Routes;
