# ng-setup — MEDICO HRMS Component Scaffolder

You are a senior Angular developer scaffolding new standards-compliant MEDICO HRMS code.

Load and follow these standards: `.claude/standards/angular-standards.md`

## Usage
```
/ng-setup <FeatureName> <type>
```

Types: `list` | `form` | `service` | `interface` | `dialog` | `pipe`

Examples:
- `/ng-setup LeaveManagement list`     → list page with table
- `/ng-setup CreateLeave form`         → create/edit form page
- `/ng-setup LeaveManagement service`  → signal-based service
- `/ng-setup Leave interface`          → interface + CreateRequest type
- `/ng-setup LeaveApproval dialog`     → confirm dialog usage

## Derive names from input
- `featureName` = PascalCase (e.g. `LeaveManagement`)
- `fileName` = kebab-case (e.g. `leave-management`)
- `module` = first word kebab-case (e.g. `leave`)
- `selector` = `app-{fileName}`

---

## type: list

Scaffold a list page with the shared `<app-common-filters>` filter bar (export buttons projected), a section header, and a data table.

**`pages/{fileName}/{fileName}-list.component.ts`:**
```typescript
import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { NgClass } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TranslateModule } from '@ngx-translate/core';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { FilterField } from '@/core/interface/common-filter-config';
import { {featureName}Service } from '@/core/service/{fileName}.service';
import { {featureName} } from '@/core/interface/{fileName}.interface';

@Component({
  selector: 'app-{fileName}-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, ReactiveFormsModule, TableModule, ButtonModule, TagModule, ToastModule, TranslateModule, CommonFiltersComponent],
  templateUrl: './{fileName}-list.component.html',
  styleUrl: './{fileName}-list.component.scss'
})
export class {featureName}ListComponent implements OnInit {
  private readonly service       = inject({featureName}Service);
  private readonly router        = inject(Router);
  private readonly dialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);

  items: {featureName}[] = [];

  // Filter model + config for the shared <app-common-filters> bar (ARCH-06).
  // Declare any option arrays ABOVE FILTER_FIELDS, then reference this.<opts>.
  filters: Record<string, unknown> = { searchName: '' };
  readonly FILTER_FIELDS: FilterField[] = [
    { key: 'searchName', label: 'app.label.name', type: 'text', placeholder: 'app.placeholder.name' },
    // { key: 'selectedStatus', label: 'app.label.status', type: 'select', options: this.statusOptions },
    // { key: 'fromDate', label: 'app.label.from.date', type: 'date', placeholder: 'app.placeholder.from.date' },
  ];

  ngOnInit(): void {
    this.applyFilters();
  }

  search(): void { this.applyFilters(); }
  // The shared bar clears `filters` via two-way binding before reset() fires.
  reset(): void { this.applyFilters(); }

  private applyFilters(): void {
    const name = ((this.filters['searchName'] as string) || '').trim().toLowerCase();
    this.items = this.service.getAll().filter(i => !name || i.name.toLowerCase().includes(name));
  }

  navigateToCreate(): void {
    this.router.navigate(['{fileName}/create']);
  }

  navigateToEdit(id: number): void {
    this.router.navigate(['{fileName}/edit', id]);
  }

  confirmDelete(id: number): void {
    this.dialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog danger',
        data: {
          header: 'Confirmation',
          headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
          message: 'Are you sure that you want to delete this record?',
          submitButton: 'Yes, Delete',
          submitIcon: 'pi pi-trash',
          cancelButton: 'Cancel',
          cancelIcon: 'fa-solid fa-times'
        }
      },
      () => {
        this.service.delete(id);
        this.items = this.service.getAll();
        this.messageService.add({ severity: 'success', summary: 'Deleted', detail: 'Record deleted.' });
      }
    );
  }

  exportExcel(): void {
    this.messageService.add({ severity: 'info', summary: 'Excel Export', detail: 'Export will be available once connected to the backend.' });
  }

  exportPdf(): void {
    this.messageService.add({ severity: 'info', summary: 'PDF Export', detail: 'Export will be available once connected to the backend.' });
  }

  trackById(_: number, item: { id: number }): number { return item.id; }
}
```

**`pages/{fileName}/{fileName}-list.component.html`:**
```html
<p-toast />

<!-- Filter bar (shared component, ARCH-06). Export buttons are projected —
     the component renders them in their own card BELOW the filter. -->
<app-common-filters
  [fields]="FILTER_FIELDS"
  [(value)]="filters"
  (search)="search()"
  (reset)="reset()"
>
  <button type="button" class="icon-btn" style="background:#166534;border-color:#166534;" (click)="exportExcel()">
    <span class="icon-btn__icon-wrapper"><i class="fa-solid fa-file-excel icon-btn__icon-wrapper__icon" style="color:#166534;"></i></span>
    <span class="icon-btn__text">Excel</span>
  </button>
  <button type="button" class="icon-btn" style="background:#b91c1c;border-color:#b91c1c;" (click)="exportPdf()">
    <span class="icon-btn__icon-wrapper"><i class="fa-solid fa-file-pdf icon-btn__icon-wrapper__icon" style="color:#b91c1c;"></i></span>
    <span class="icon-btn__text">PDF</span>
  </button>
</app-common-filters>

<!-- Section header -->
<div class="request-header accent mb-3">
  <i class="pi pi-list"></i> {featureName}
  <div class="request-action">
    <p-button label="Add New" icon="pi pi-plus" (onClick)="navigateToCreate()" />
  </div>
</div>

<!-- Data table -->
<div class="card">
  <p-table [value]="items" class="secondary-table" [scrollable]="true" scrollHeight="450px">
    <ng-template pTemplate="header">
      <tr>
        <th>#</th>
        <th>Name</th>
        <th>Status</th>
        <th>Actions</th>
      </tr>
    </ng-template>
    <ng-template pTemplate="body" let-item let-i="rowIndex">
      <tr>
        <td>{{ i + 1 }}</td>
        <td>{{ item.name }}</td>
        <td><p-tag [value]="item.status" /></td>
        <td>
          <p-button icon="pi pi-pencil" severity="info"   [rounded]="true" [text]="true" (onClick)="navigateToEdit(item.id)" />
          <p-button icon="pi pi-trash"  severity="danger" [rounded]="true" [text]="true" (onClick)="confirmDelete(item.id)" />
        </td>
      </tr>
    </ng-template>
    <ng-template pTemplate="emptymessage">
      <tr><td colspan="4" class="text-center p-4">No records found.</td></tr>
    </ng-template>
  </p-table>
</div>
```

**`pages/{fileName}/{fileName}-list.component.scss`:** (empty — use utility classes)

---

## type: form

Scaffold a create/edit form page.

**`pages/{fileName}/create-{fileName}/{fileName}-form.component.ts`:**
```typescript
import { Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { NgClass } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { TranslateModule } from '@ngx-translate/core';
import { {featureName}Service } from '@/core/service/{fileName}.service';
import { CreateFeatureRequest } from '@/core/interface/{fileName}.interface';

@Component({
  selector: 'app-{fileName}-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, ReactiveFormsModule, InputTextModule, SelectModule, ButtonModule, ToastModule, TranslateModule],
  templateUrl: './{fileName}-form.component.html',
  styleUrl: './{fileName}-form.component.scss'
})
export class {featureName}FormComponent implements OnInit {
  private readonly service        = inject({featureName}Service);
  private readonly fb             = inject(FormBuilder);
  private readonly route          = inject(ActivatedRoute);
  private readonly router         = inject(Router);
  private readonly messageService = inject(MessageService);

  form!: FormGroup;
  editId: number | null = null;
  isEdit = false;

  ngOnInit(): void {
    this.form = this.fb.group({
      name:   ['', [Validators.required, Validators.minLength(2)]],
      status: ['', Validators.required]
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.editId = Number(id);
      this.isEdit = true;
      const item = this.service.getById(this.editId);
      if (item) this.form.patchValue(item);
    }
  }

  hasError(field: string, error: string = 'required'): boolean {
    const control = this.form.get(field);
    return !!control && control.hasError(error) && (control.dirty || control.touched);
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    if (this.isEdit && this.editId) {
      this.service.update(this.editId, this.form.value);
      this.messageService.add({ severity: 'success', summary: 'Updated', detail: 'Record updated successfully.' });
    } else {
      this.service.create(this.form.value);
      this.messageService.add({ severity: 'success', summary: 'Created', detail: 'Record created successfully.' });
    }
    this.router.navigate(['{fileName}/list']);
  }

  onCancel(): void {
    this.router.navigate(['{fileName}/list']);
  }
}
```

**`pages/{fileName}/create-{fileName}/{fileName}-form.component.html`:**
```html
<p-toast />

<div class="request-header accent mb-3">
  <i class="pi pi-plus-circle"></i> {{ isEdit ? 'Edit {featureName}' : 'Create {featureName}' }}
</div>

<div class="card">
  <form [formGroup]="form" (ngSubmit)="onSubmit()">
    <div class="grid">

      <div class="col-12 md:col-6 field">
        <label class="required-field" for="name">Name</label>
        <p-inputtext id="name" formControlName="name" class="w-full" />
        @if (hasError('name')) {
          <small class="text-red-500">Name is required.</small>
        }
        @if (hasError('name', 'minlength')) {
          <small class="text-red-500">Minimum 2 characters.</small>
        }
      </div>

      <div class="col-12 md:col-6 field">
        <label class="required-field" for="status">Status</label>
        <p-select id="status" formControlName="status" class="w-full"
          [options]="[{label:'Active',value:'Active'},{label:'Inactive',value:'Inactive'}]"
          optionLabel="label" optionValue="value" placeholder="Select status" />
        @if (hasError('status')) {
          <small class="text-red-500">Status is required.</small>
        }
      </div>

    </div>

    <div class="flex gap-2 mt-3">
      <p-button type="submit" label="{{ isEdit ? 'Update' : 'Save' }}" icon="pi pi-check" />
      <p-button type="button" label="Cancel" severity="secondary" outlined (onClick)="onCancel()" />
    </div>
  </form>
</div>
```

---

## type: service

Scaffold a signal-based in-memory service (no HttpClient).

**`core/service/{fileName}.service.ts`:**
```typescript
import { Injectable, signal } from '@angular/core';
import { {featureName}, Create{featureName}Request } from '../interface/{fileName}.interface';

@Injectable({ providedIn: 'root' })
export class {featureName}Service {
  private _items = signal<{featureName}[]>([
    { id: 1, name: 'Sample A', status: 'Active'   },
    { id: 2, name: 'Sample B', status: 'Inactive' },
  ]);
  private nextId = 3;

  getAll(): {featureName}[]                              { return this._items(); }
  getById(id: number): {featureName} | undefined         { return this._items().find(i => i.id === id); }

  create(payload: Create{featureName}Request): void {
    this._items.update(items => [...items, { ...payload, id: this.nextId++, status: 'Pending' }]);
  }

  update(id: number, payload: Partial<Create{featureName}Request>): void {
    this._items.update(items => items.map(i => i.id === id ? { ...i, ...payload } : i));
  }

  delete(id: number): void {
    this._items.update(items => items.filter(i => i.id !== id));
  }
}
```

---

## type: interface

Scaffold the interface and create-request type.

**`core/interface/{fileName}.interface.ts`:**
```typescript
export interface {featureName} {
  id: number;
  name: string;
  status: string;
  // add fields here
}

export interface Create{featureName}Request {
  name: string;
  status: string;
  // match {featureName} minus id and server-set fields
}
```

---

## type: dialog

Scaffold a confirm/action dialog call using the shared AppDialogService.

```typescript
// In the host component:
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';

private readonly dialogService = inject(AppDialogService);

// styleClass variants: 'confirm-dialog danger' | 'confirm-dialog success' | 'confirm-dialog primary' | 'confirm-dialog warning' | 'confirm-dialog secondary'

openConfirmDelete(id: number): void {
  this.dialogService.open(
    ConfirmDialogComponent,
    {
      styleClass: 'confirm-dialog danger',
      data: {
        header: 'Confirmation',
        headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
        message: 'Are you sure you want to delete this record?',
        submitButton: 'Yes, Delete',
        submitIcon: 'pi pi-trash',
        cancelButton: 'Cancel',
        cancelIcon: 'fa-solid fa-times'
      }
    },
    () => this.service.delete(id)
  );
}

openConfirmApprove(id: number): void {
  this.dialogService.open(
    ConfirmDialogComponent,
    {
      styleClass: 'confirm-dialog success',
      data: {
        header: 'Approve',
        headerIcon: 'pi pi-check-circle',
        message: 'Are you sure you want to approve this record?',
        submitButton: 'Yes, Approve',
        submitIcon: 'pi pi-check',
        cancelButton: 'Cancel',
        cancelIcon: 'fa-solid fa-times'
      }
    },
    () => this.service.update(id, { status: 'Approved' })
  );
}
```

---

## type: pipe

**`core/pipes/{fileName}.pipe.ts`:**
```typescript
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: '{camelCaseFeatureName}', standalone: true, pure: true })
export class {featureName}Pipe implements PipeTransform {
  transform(value: any, ...args: any[]): any {
    return value;
  }
}
```

---

## routes file (always generate alongside list + form)

**`pages/{fileName}/{fileName}.routes.ts`:**
```typescript
import { Routes } from '@angular/router';

export default [
  {
    path: 'list',
    data: { breadcrumb: '{featureName}' },
    loadComponent: () =>
      import('./{fileName}-list/{fileName}-list.component').then(m => m.{featureName}ListComponent)
  },
  {
    path: 'create',
    data: { breadcrumb: 'Create {featureName}' },
    loadComponent: () =>
      import('./create-{fileName}/{fileName}-form.component').then(m => m.{featureName}FormComponent)
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit {featureName}' },
    loadComponent: () =>
      import('./create-{fileName}/{fileName}-form.component').then(m => m.{featureName}FormComponent)
  }
] as Routes;
```

**Add to `pages/pages.routes.ts`:**
```typescript
{
  path: '{fileName}',
  data: { breadcrumb: '{featureName}' },
  loadChildren: () =>
    import('./{fileName}/{fileName}.routes').then(m => m.default)
}
```

---

## After Generation

Output in this order:
1. All generated file paths with full content
2. Route entry to add to `pages.routes.ts`
3. Interfaces created in `core/interface/`
4. Translation keys to add to the correct `src/assets/i18n/en/*.json` file using `app.<type>.<field>` format — the key names the CONTENT not the screen: **no module/feature name**, **no page/screen context** (hub/detail/list/directory/page/panel/section/common), no sub-type qualifiers. Example: `app.label.staff.name`, `app.title.entities`, `app.button.submit`. Add the same keys to `src/assets/i18n/hi/*.json`.
