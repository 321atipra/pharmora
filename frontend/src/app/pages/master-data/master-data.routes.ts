import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./master-data-list/master-data-list.component').then(
        (m) => m.MasterDataListComponent,
      ),
  },
] as Routes;
