import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () =>
      import('./staff-list/staff-list.component').then(
        (m) => m.StaffListComponent,
      ),
  },
  {
    path: 'create',
    data: { breadcrumb: 'Add Staff' },
    loadComponent: () =>
      import('./staff-form/staff-form.component').then(
        (m) => m.StaffFormComponent,
      ),
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Staff' },
    loadComponent: () =>
      import('./staff-form/staff-form.component').then(
        (m) => m.StaffFormComponent,
      ),
  },
  {
    path: 'roles',
    data: { breadcrumb: 'Role & Permission Matrix' },
    loadComponent: () =>
      import('./role-permission-matrix/role-permission-matrix.component').then(
        (m) => m.RolePermissionMatrixComponent,
      ),
  },
  {
    path: 'approval-limits',
    data: { breadcrumb: 'Approval Limits' },
    loadComponent: () =>
      import('./approval-limits/approval-limits.component').then(
        (m) => m.ApprovalLimitsComponent,
      ),
  },
] as Routes;
