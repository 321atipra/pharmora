import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./report-list/report-list.component').then(
        (m) => m.ReportListComponent,
      ),
  },
  {
    path: 'generate',
    data: { breadcrumb: 'Generate Report' },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./report-form/report-form.component').then(
            (m) => m.ReportFormComponent,
          ),
      },
      {
        path: ':id',
        loadComponent: () =>
          import('./report-form/report-form.component').then(
            (m) => m.ReportFormComponent,
          ),
      },
    ],
  },
] as Routes;
