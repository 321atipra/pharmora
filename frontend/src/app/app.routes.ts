import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { dataResolver } from './core/guards/data.resolver';

export const routes: Routes = [
  {
    path: '',
    canActivate: [authGuard],
    resolve: { data: dataResolver },
    loadComponent: () =>
      import('./layout/components/app.layout').then(
        (m) => m.AppLayoutComponent,
      ),
    children: [
      {
        path: '',
        loadChildren: () =>
          import('./pages/pages.routes').then((m) => m.default),
      },
    ],
  },
  {
    path: 'auth',
    loadChildren: () =>
      import('./pages/auth/auth.routes').then((m) => m.default),
  },
  {
    path: 'notfound',
    loadComponent: () =>
      import('./pages/notfound/notfound.component').then(
        (m) => m.NotfoundComponent,
      ),
  },
  { path: '**', redirectTo: '/notfound' },
];
