import { Routes } from '@angular/router';

export default [
  {
    path: '',
    data: { breadcrumb: 'Dashboard' },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
    ],
  },
  {
    path: 'medicine',
    data: { breadcrumb: 'Medicines' },
    loadChildren: () =>
      import('./medicine/medicine.routes').then((m) => m.default),
  },
  {
    path: 'category',
    data: { breadcrumb: 'Category Management' },
    loadChildren: () =>
      import('./category/category.routes').then((m) => m.default),
  },
  {
    path: 'stock-in',
    data: { breadcrumb: 'Stock-In' },
    loadChildren: () =>
      import('./stock-in/stock-in.routes').then((m) => m.default),
  },
  {
    path: 'pack-size',
    data: { breadcrumb: 'Pack Sizes' },
    loadChildren: () =>
      import('./pack-unit/pack-unit.routes').then((m) => m.default),
  },
  {
    path: 'supplier',
    data: { breadcrumb: 'Suppliers' },
    loadChildren: () =>
      import('./supplier/supplier.routes').then((m) => m.default),
  },
  {
    path: 'customer',
    data: { breadcrumb: 'Customers' },
    loadChildren: () =>
      import('./customer/customer.routes').then((m) => m.default),
  },
  {
    path: 'purchase',
    data: { breadcrumb: 'Purchase Management' },
    loadChildren: () =>
      import('./purchase/purchase.routes').then((m) => m.default),
  },
  {
    path: 'purchase-return',
    data: { breadcrumb: 'Purchase Return' },
    loadChildren: () =>
      import('./purchase-return/purchase-return.routes').then((m) => m.default),
  },
  {
    path: 'sales',
    data: { breadcrumb: 'Sales' },
    loadChildren: () => import('./sales/sales.routes').then((m) => m.default),
  },
  {
    path: 'sales-return',
    data: { breadcrumb: 'Sales Return' },
    loadChildren: () =>
      import('./sales-return/sales-return.routes').then((m) => m.default),
  },
  {
    path: 'inventory',
    data: { breadcrumb: 'Inventory Management' },
    loadChildren: () =>
      import('./inventory/inventory.routes').then((m) => m.default),
  },
  {
    path: 'batch',
    data: { breadcrumb: 'Batch Management' },
    loadChildren: () => import('./batch/batch.routes').then((m) => m.default),
  },
  {
    path: 'expiry',
    data: { breadcrumb: 'Expiry Management' },
    loadChildren: () => import('./expiry/expiry.routes').then((m) => m.default),
  },
  {
    path: 'discount',
    data: { breadcrumb: 'Discount Rules' },
    loadChildren: () =>
      import('./discount/discount.routes').then((m) => m.default),
  },
  {
    path: 'notifications',
    data: { breadcrumb: 'Alert Center' },
    loadChildren: () =>
      import('./notifications/notifications.routes').then((m) => m.default),
  },
  {
    path: 'staff',
    data: { breadcrumb: 'Staff & Roles' },
    loadChildren: () => import('./staff/staff.routes').then((m) => m.default),
  },
  {
    path: 'report',
    data: { breadcrumb: 'Reports & Analytics' },
    loadChildren: () => import('./report/report.routes').then((m) => m.default),
  },
  {
    path: 'settings',
    data: { breadcrumb: 'Settings' },
    loadChildren: () =>
      import('./settings/settings.routes').then((m) => m.default),
  },
  {
    path: 'audit',
    data: { breadcrumb: 'Audit Log' },
    loadChildren: () => import('./audit/audit.routes').then((m) => m.default),
  },
] as Routes;
