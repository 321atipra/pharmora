# MEDICO HRMS — Project Guide for Claude

This file is auto-loaded every session. It defines how this Angular project is structured and how CSS must be written.

---

## 1. Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Angular | 19 (standalone) |
| UI Library | PrimeNG | 19.1.4 |
| CSS Utility | Tailwind CSS | 3.4 |
| Layout Grid | PrimeFlex | 4.0 |
| Icons | PrimeIcons + Font Awesome 6 | — |
| Language | TypeScript (strict) | — |
| Styles | SCSS | — |
| Font | Poppins | — |
| Charts | Chart.js | 4.4 |

---

## 2. How a New Feature Module is Created

### Step 1 — Folder Structure
Every feature lives under `src/app/pages/<feature-name>/`:

```
src/app/pages/leave-management/
├── leave-management.routes.ts        ← route definitions
├── leave-list/
│   ├── leave-list.component.ts
│   ├── leave-list.component.html
│   └── leave-list.component.scss
├── create-leave/
│   ├── create-leave.component.ts
│   ├── create-leave.component.html
│   └── create-leave.component.scss
└── view-leave/
    ├── view-leave.component.ts
    ├── view-leave.component.html
    └── view-leave.component.scss
```

Services and interfaces live in `src/app/core/`:
```
src/app/core/
├── service/leave-management.service.ts
└── interface/leave-management.interface.ts
```

---

### Step 2 — Routes File
```typescript
// leave-management.routes.ts
import { Routes } from '@angular/router';

export default [
  {
    path: 'list',
    data: { breadcrumb: 'Leave Management' },
    loadComponent: () =>
      import('./leave-list/leave-list.component').then(m => m.LeaveListComponent)
  },
  {
    path: 'create',
    data: { breadcrumb: 'Create Leave' },
    loadComponent: () =>
      import('./create-leave/create-leave.component').then(m => m.CreateLeaveComponent)
  },
  {
    path: 'edit/:id',
    data: { breadcrumb: 'Edit Leave' },
    loadComponent: () =>
      import('./create-leave/create-leave.component').then(m => m.CreateLeaveComponent)
  }
] as Routes;
```

---

### Step 3 — Register in pages.routes.ts
Add to `src/app/pages/pages.routes.ts`:
```typescript
{
  path: 'leave',
  data: { breadcrumb: 'Leave Management' },
  loadChildren: () =>
    import('./leave-management/leave-management.routes').then(m => m.default)
}
```

---

### Step 4 — Component Template
All components are **standalone**:
```typescript
@Component({
  selector: 'app-leave-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    TagModule,
    NgClass,
    // ...only what this component needs — NEVER import CommonModule
  ],
  templateUrl: './leave-list.component.html',
  styleUrl: './leave-list.component.scss'
})
export class LeaveListComponent implements OnInit {
  private service = inject(LeaveManagementService);
  // ...
}
```

---

### Step 5 — Service (Mock Data — No Backend)
This is a PROTOTYPE. All services use hardcoded in-memory arrays. No HttpClient, no HTTP calls.

```typescript
import { Injectable, signal } from '@angular/core';
import { Leave, CreateLeaveRequest } from '../interface/leave-management.interface';

@Injectable({ providedIn: 'root' })
export class LeaveManagementService {
  private _items = signal<Leave[]>([
    { id: 1, staffName: 'John Doe',    type: 'Annual',  from: '2024-06-01', to: '2024-06-03', status: 'Approved' },
    { id: 2, staffName: 'Jane Smith',  type: 'Sick',    from: '2024-06-05', to: '2024-06-06', status: 'Pending'  },
    { id: 3, staffName: 'Ravi Kumar',  type: 'Casual',  from: '2024-06-10', to: '2024-06-10', status: 'Rejected' },
  ]);
  private nextId = 4;

  getAll(): Leave[]                      { return this._items(); }
  getById(id: number): Leave | undefined { return this._items().find(i => i.id === id); }

  create(payload: CreateLeaveRequest): void {
    this._items.update(items => [...items, { ...payload, id: this.nextId++, status: 'Pending' }]);
  }
  update(id: number, payload: Partial<CreateLeaveRequest>): void {
    this._items.update(items => items.map(i => i.id === id ? { ...i, ...payload } : i));
  }
  delete(id: number): void {
    this._items.update(items => items.filter(i => i.id !== id));
  }
}
```

---

## 3. CSS Architecture — How Styles Are Used

### Four CSS layers work together (load order matters):

```
┌──────────────────────────────────────────────────────────┐
│  1. Tailwind CSS — utility classes                       │
│     flex, grid, gap-2, mb-3, text-center, etc.          │
├──────────────────────────────────────────────────────────┤
│  2. PrimeFlex — layout grid                              │
│     .grid .col-12 .md:col-6 .p-3 etc.                   │
├──────────────────────────────────────────────────────────┤
│  3. MEDICO Layout SCSS (_commons + _global)                │
│     .common-card .secondary-table .request-header        │
│     Input/button sizing, fonts, PrimeNG overrides        │
├──────────────────────────────────────────────────────────┤
│  4. _theme.scss — CSS vars + prototype overrides  │
│     --app-primary, --app-danger … CSS custom properties      │
│     Loads LAST — overrides any conflicting layer 3 rules │
└──────────────────────────────────────────────────────────┘
```

Always use CSS custom properties in component SCSS (never raw hex):
`color: var(--app-primary)` not `color: #14b8a6`

---

## 4. MEDICO Custom CSS Classes (must use these)

### 4.1 Stat Cards (Summary KPI row)

A list/dashboard screen's summary KPI cards are the shared, config-driven **`<app-common-stats>`** component (`StatCard[]` from `core/interface/common-stat-config.ts`). Pass a `StatCard[]` — do **not** hand-roll the `.common-card` grid in a feature template (ARCH-06). The component owns the grid, responsive columns, `₹`/number formatting, and the `.common-card`/`.icon` theming below.

```html
<!-- top of the list screen, above the filter bar -->
<app-common-stats [stats]="stats()" />
```
```typescript
readonly stats = computed<StatCard[]>(() => {
  const rows = this.allRows();               // compute over the full dataset, not the filtered view
  return [
    { label: 'app.label.total.medicines', value: rows.length, icon: 'pi pi-box', variant: 'primary' },
    { label: 'app.label.active', value: rows.filter(m => m.status === 'Active').length, icon: 'pi pi-check-circle', variant: 'success' },
    { label: 'app.label.prescription.required', value: rows.filter(m => m.prescriptionRequired === 'Yes').length, icon: 'pi pi-file-edit', variant: 'accent' },
    { label: 'app.label.otc', value: rows.filter(m => m.scheduleType === 'OTC').length, icon: 'pi pi-shopping-cart', variant: 'info' },
  ];
});
```
- `StatCard`: `{ label (i18n key), value (number|string), icon, variant, currency? }`. Set `currency: true` to render `₹` + 2-decimal formatting.
- **Color variants:** `primary` `secondary` `info` `danger` `success` `accent` `premium` (map to `.common-card`/`.icon` in `_commons.scss` + number colour in `_theme.scss`).
- Default layout is 4-up on desktop (`col-12 sm:col-6 md:col-3`); override with `[colClass]`.

The card anatomy the component renders (reference only — feature code must not reproduce it):
```html
<div class="common-card primary">
  <div class="icon primary"><i class="pi pi-users"></i></div>
  <div class="info"><div class="info-text"><span>Total Staff</span><strong>{{ count }}</strong></div></div>
</div>
```

| Property | Value |
|----------|-------|
| background | `#ffffff` |
| border | `1px solid <color>` (per variant, from `_commons.scss`) |
| border-radius | `18px` |
| padding | `1rem 1.25rem` |
| icon size | `42px × 42px` |
| icon border-radius | `12px` |
| icon background | gradient `linear-gradient(135deg, …)` + box-shadow |
| shadow | `0 10px 24px rgba(0,0,0,0.06)` |
| number (`strong`) | color matches icon accent (from `_theme.scss`) |

---

### 4.2 Section Header (form / detail pages only)

**List pages do NOT use `.request-header`** — the list standard is the rounded-card wrapper (§4.5): the page title lives in the export bar's `[title]`/`[count]`, and page action buttons are `ExportAction` ids in `[buttons]`. Flag any `.request-header` on a list page (CSS-05).

On **form / detail** pages `.request-header accent` is still the standard section header. There, **always place it OUTSIDE and BEFORE the `.card` div — never inside it.**
The `.card` has `padding: 2rem` on all sides; putting the header inside indents it and merges two shadows incorrectly.

```html
<!-- ✅ correct (form/detail page) — header is a sibling BEFORE the card -->
<div class="request-header accent mb-3">
  <i class="pi pi-plus-circle"></i>
  Section Title
</div>
<div class="card mb-3">
  <!-- form content here -->
</div>

<!-- ❌ violation — header nested inside card -->
<div class="card mb-3">
  <div class="request-header accent mb-3">...</div>
  ...
</div>
```

| Property | Value |
|----------|-------|
| background | `#ffffff` |
| border-radius | `14px` |
| border-bottom (accent) | `4px solid #0d9488` |
| color (accent) | `#0d9488` |
| shadow | `0 8px 20px rgba(0,0,0,0.08)` |

---

### 4.3 Data Table

**Feature templates must NEVER render a raw `<p-table>` / `<table>`** (ARCH-06). Use the shared,
config-driven table components — only `common-table` / `common-edit-table` themselves use `<p-table>` directly.

| Table is… | Use | See |
|-----------|-----|-----|
| **Read-only** list/grid | `<app-common-table [data] [config] (actionClick)>` | below |
| **Editable** (row-edit, editable cells, per-row delete) | `<app-common-edit-table [data] [config] (actionClick)>` | §15 |

**Read-only — `<app-common-table>`** (config-driven; `CommonTableConfig` from `core/interface/common-table-config.ts`):
```html
<app-common-table
  [data]="items()" [totalRecords]="items().length" [config]="ITEMS_CONFIG"
  (actionClick)="handleAction($event)">
</app-common-table>
```
```typescript
readonly ITEMS_CONFIG: CommonTableConfig = {
  tableId: 'ITEMS', dataKey: 'id', hasAccordian: false,
  desktopColumns: { name: 'Name', status: 'Status' },   // field → header label
  tagColumns: ['status'],                                // render as <p-tag>
  actions: [
    { buttonId: ActionConstant.EDIT, icon: 'pi pi-pencil', severity: 'info', type: 'BUTTON' },
    { buttonId: ActionConstant.DELETE, icon: 'pi pi-trash', severity: 'danger', type: 'BUTTON' },
  ],
};
```
Handle row buttons in `handleAction(e)` via `e.action` (`ActionConstant.EDIT` / `.DELETE` / …). The shared
component owns the theming below, mobile card view, sorting, and paging — do not re-implement them.

| Property | Value |
|----------|-------|
| Header row 1 bg | `#f1f5f9` |
| Header row 2 bg | `#14b8a6` (white text) |
| Row hover | `#f1f5f9` |
| Cell border | `#d1d5db` |
| Cell padding | `0.75rem` |

---

### 4.4 Confirm Dialog

Use `AppDialogService` to open `ConfirmDialogComponent` — never use inline `p-dialog` for confirmations.

```typescript
// In any component that needs a confirm dialog
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';

private readonly appDialogService = inject(AppDialogService);

confirmDelete(id: number) {
  this.appDialogService.open(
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
    () => this.service.delete(id)
  );
}
```

**`styleClass` color variants:** `confirm-dialog danger` · `confirm-dialog success` · `confirm-dialog primary` · `confirm-dialog warning` · `confirm-dialog secondary`

---

### 4.5 Export / Action Bar + the List-Page Card

Use the shared, config-driven **`<app-common-export>`** component (`ExportButton[]` from `core/interface/common-export-config.ts`). It renders the `.icon-btn` button row. Never hand-roll the `.icon-btn` buttons in a feature template (ARCH-06).

**List-page layout (CSS-05):** the export bar and the table sit together inside ONE rounded-card wrapper — no `.request-header`, no `<div class="card">`:

```html
<div [ngClass]="!isMobile ? 'border-round-xl shadow-3 bg-white p-2' : 'p-0 mt-2'">
  <app-common-export
    [buttons]="buttons"
    (action)="onExport($event)"
    [title]="'app.title.medicine.catalog'"
    [count]="medicines().length"
  />
  <app-common-table [data]="medicines()" [totalRecords]="medicines().length"
    [config]="LIST_CONFIG" (actionClick)="handleAction($event)"></app-common-table>
</div>
```

`[buttons]` takes an **array of ids** (`ExportAction`), each resolved to its label/icon/colour from `EXPORT_BUTTON_MAP`. Optionally pass `[title]` (an i18n key) + `[count]` to render a `"<Title> · <count>"` header on the LEFT of the bar — this replaces the old section header and gives every list its titled header.

**Page-level actions live in this bar too** — not in a header `<p-button>` row. `NEW` (Add New) is just another id; workflow actions have their own ids (`LEDGER`, `GRN`, `THREE_WAY_MATCH`, `NEW_PO`, `MARK_ALL_READ` — see supplier-list, purchase-list, alert-center). Need a new page action? Add an id + entry to `export.constant.ts` (label i18n key, `fa-solid` icon, colour: green `#166534` for create-type, muted slate `#64748b` for secondary) and route it in `onExport`.

```typescript
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';
import { NgClass } from '@angular/common';
// @Component imports: [CommonExportComponent, NgClass]
private readonly layoutService = inject(LayoutService);
get isMobile(): boolean { return this.layoutService.isMobile(); }

readonly buttons = [ExportAction.EXCEL, ExportAction.PDF, ExportAction.CSV, ExportAction.NEW];

// (action) emits the clicked id — route page actions, toast for real exports
onExport(action: string): void {
  if (action === ExportAction.NEW) { this.addMedicine(); return; }
  this.messageService.add({
    severity: 'info',
    summary: this.translate.instant('app.label.export'),
    detail: this.translate.instant('app.label.backend.pending'),
  });
}
```

**Config** (`core/constrains/export.constant.ts`): `ExportAction` ids (`EXCEL`/`PDF`/`CSV`/`NEW`/`LEDGER`/`NEW_PO`/`GRN`/`THREE_WAY_MATCH`/`MARK_ALL_READ`) · `EXPORT_COLORS` (change a colour once here, applies everywhere) · `EXPORT_BUTTON_MAP` (id → `ExportButton`) · `DEFAULT_EXPORT_IDS` (Excel/PDF/CSV). `ExportButton = { id, label, icon, color }`.
**Inputs/outputs:** `[buttons]` id array (default `DEFAULT_EXPORT_IDS`) · `[title]` i18n key + `[count]` render the optional left header · `(action)` emits the clicked id (including page-action ids).
**Color reference:** Excel `#166534` · PDF `#b91c1c` · CSV `#14b8a6` · New/New PO `#166534` · secondary actions `#64748b` (from `EXPORT_COLORS`).
> `.icon-btn` is a global class (`tailwind.css` `@layer components`); the component owns the markup — pages just pass config.

---

### 4.6 Filter Bar

Every list screen's filter section (the `.request-header accent` "Filters" bar + the `grid formgrid` field card + Reset/Search) is the shared **`<app-common-filters>`** component (config-driven; `FilterField[]` from `core/interface/common-filter-config.ts`). Never hand-roll it (ARCH-06).

The filter bar is a **collapsible accordion**: the "Filters" header (a `<button>`) toggles the field grid open/closed (chevron + active-count badge). Export buttons are **not** part of this component — they live in the rounded list card below it (see §4.5):

```html
<app-common-filters
  [fields]="FILTER_FIELDS" [(value)]="filters"
  (search)="search()" (reset)="reset()">
</app-common-filters>

<!-- rounded list card: export/action bar + table (no section header — CSS-05) -->
<div [ngClass]="!isMobile ? 'border-round-xl shadow-3 bg-white p-2' : 'p-0 mt-2'">
  <app-common-export [buttons]="buttons" (action)="onExport($event)"
    [title]="'app.title.…'" [count]="rows().length" />
  <app-common-table … />
</div>
```
```typescript
filters: Record<string, unknown> = { searchName: '', selectedStatus: null };
readonly FILTER_FIELDS: FilterField[] = [
  { key: 'searchName',     label: 'app.label.name',   type: 'text',   placeholder: 'app.placeholder.name' },
  { key: 'selectedStatus', label: 'app.label.status', type: 'select', options: this.statusOptions, placeholder: 'app.placeholder.status' },
  // type: 'date' renders via app-wrap-datepicker; type: 'select' renders via app-wrap-select
];
```
- Declare option arrays **before** `FILTER_FIELDS` (class fields initialise in order, so `this.statusOptions` must exist first).
- `search()` reads `this.filters['key']`; `reset()` just re-runs your refresh (the bar clears `filters` via two-way binding first).
- `placeholder` is **required** on every field. `select` fields render via `app-wrap-select` (always filterable + `showClear`); the placeholder is the empty-state text (e.g. `app.placeholder.status` → "Select Status").
- Export buttons are a separate `<app-common-export>` (see §4.5) inside the rounded list card — **not** inside the filter component.
- Optional inputs: `[startCollapsed]="true"` (start collapsed) · `[gap]` / `[collapsedGap]` (CSS length for the header→fields spacing when open/closed; defaults `0.5rem` / `1rem`).

---

## 5. PrimeNG Form Controls — How CSS is Applied

All inputs share these global styles (do NOT override in component SCSS):

| Control | Height (mobile/tablet/desktop) | BG | Border |
|---------|-------------------------------|-----|--------|
| `p-inputtext` | 32px / 34px / 36px | `#eef1f6` | none |
| `p-select` | 32px / 34px / 36px | `#eef1f6` | none |
| `p-multiselect` | 32px | `#eef1f6` | none |
| `p-textarea` | min 60px / 70px / 80px | `#eef1f6` | none |
| `p-button` | 30px / 32px / 34px | PrimeNG theme | — |

Heights set by `_theme.scss` (loads last — these values win over `_global.scss`).

### Standard Form Field
```html
<div class="col-12 md:col-6 field">
  <label class="required-field">Field Label</label>
  <p-inputtext formControlName="fieldName" class="w-full" />
</div>
```

---

## 6. Color Palette — Use ONLY These Values

Names are **role-based**, not color-based — the variable name never has to change when the palette changes. Always reference the token (`var(--app-primary)`), never the raw hex.

| Token | Hex | Use For |
|-------|-----|---------|
| `--app-primary` | `#14b8a6` | Primary brand, borders, icons, stat cards, sidebar active/icons |
| `--app-primary-dark` | `#0d9488` | Section header accent, primary hover |
| `--app-secondary` | `#f43f5e` | Secondary actions |
| `--app-info` | `#06b6d4` | Info, neutral positive |
| `--app-danger` | `#ef4444` | Danger, delete, reject |
| `--app-success` | `#22c55e` | Success, approve |
| `--app-accent` | `#6366f1` | Analytics, accents |
| `--app-premium` | `#8b5cf6` | Special/premium |
| `--app-warning` | `#f59e0b` | Caution |
| `--app-input-bg` | `#eef1f6` | All form controls |
| `--app-surface` | `#f1f5f9` | Table headers, disabled |
| `--app-border` | `#d1d5db` | Table cells, textarea |
| `--app-text` | `#111827` | Main content |
| `--app-text-sec` | `#6b7280` | Subtitles, meta |
| `--app-text-dark` | `#0f172a` | App name, headings |
| `--app-text-muted` | `#64748b` | Placeholders, helpers |

**Card / icon / confirm-dialog variant classes** (role-based, match the tokens): `primary` · `secondary` · `info` · `danger` · `success` · `accent` · `premium` · `warning`

---

## 7. Layout — How Pages Are Structured

### Shell Layout
```
TopBar (64px, fixed, white)
├── Sidebar (18rem, fixed, white) — desktop only
└── Content Area (padding: 2rem desktop / 1.25rem mobile)
    └── <router-outlet>
        └── Your page component
```

### Typical List Page Template
```html
<p-toast />

<app-breadcrumbs [title]="'app.title.…' | translate" [subtitle]="'app.title.….subtitle' | translate" />

<!-- Optional KPI cards (shared, config-driven — §4.1) -->
<app-common-stats [stats]="stats()" />

<!-- Filter bar (shared, collapsible — §4.6) -->
<app-common-filters [fields]="FILTER_FIELDS" [(value)]="filters"
  (search)="search()" (reset)="reset()"></app-common-filters>

<!-- Rounded list card: export/action bar + table (no section header — §4.5) -->
<div [ngClass]="!isMobile ? 'border-round-xl shadow-3 bg-white p-2' : 'p-0 mt-2'">
  <app-common-export [buttons]="buttons" (action)="onExport($event)"
    [title]="'app.title.…'" [count]="rows().length" />
  <app-common-table [data]="rows()" [totalRecords]="rows().length"
    [config]="LIST_CONFIG" (actionClick)="handleAction($event)"></app-common-table>
</div>
```

---

## 8. Breakpoints

| Name | Width | Used For |
|------|-------|---------|
| sm | 576px | Small mobile |
| md | 768px | Tablet — input heights change |
| lg | 992px | Desktop — sidebar shows |
| xl | 1200px | Large — input/button max size |
| 2xl | 1920px | Full HD |

Use PrimeFlex responsive classes: `col-12 md:col-6 lg:col-4`

**Mobile behavior (automatic — no extra code needed):**
- Sidebar: hidden off-screen, slides in when hamburger is tapped (overlay with dark mask)
- Content: takes full width, padding reduces from 2rem → 1.25rem
- Grid columns: `col-12` stacks vertically, `md:col-*` kicks in at 768px
- Tables: scroll horizontally via `[scrollable]="true" scrollHeight="450px"`
- Inputs/buttons: height steps down automatically (36px → 34px → 32px)
- Topbar MEDICO badge: hidden on screens ≤ 576px to save space
- `<app-breadcrumbs>` page header (title/subtitle + back button): **mobile-only** — hidden at ≥ 992px, where the topbar breadcrumb trail shows page context instead. One rule in the shared component's SCSS covers every page; never wrap it per-page or duplicate the title on desktop (see NAV-07 in `angular-standards.md`).

---

## 9. SCSS Rules for Components

**DO:**
```scss
// Only write styles that cannot be done with utility classes
.custom-badge {
  border-radius: 20px;
  padding: 2px 10px;
}
```

**DO NOT:**
```scss
// Never override global input/button styles in component SCSS
.p-inputtext { background: white; }      // ❌
.p-button { height: 40px; }             // ❌
// Never hardcode palette colors — use CSS custom properties defined in _theme.scss
.title { color: #14b8a6; }              // ❌
.title { color: var(--app-primary); }      // ✅
// Never add border/shadow to sidebar logo
.logo img { border: 1px solid #ccc; }   // ❌
```

**Available CSS custom properties** (from `_theme.scss`):
`--app-primary` · `--app-primary-dark` · `--app-secondary` · `--app-info` · `--app-danger` · `--app-success` · `--app-accent` · `--app-premium` · `--app-warning` · `--app-input-bg` · `--app-surface` · `--app-border` · `--app-text` · `--app-text-sec` · `--app-text-dark` · `--app-text-muted`

---

## 10. Naming Conventions

| Type | Convention | Example |
|------|-----------|---------|
| Component class | PascalCase + Component | `LeaveListComponent` |
| Service class | PascalCase + Service | `LeaveManagementService` |
| Interface | PascalCase noun | `Leave`, `CreateLeaveRequest` |
| File name | kebab-case | `leave-list.component.ts` |
| Route path | kebab-case | `leave-management/list` |
| CSS class | kebab-case | `common-card`, `secondary-table` |
| Variables | camelCase | `leaveList`, `isLoading` |

---

## 11. Available Custom Agents

Run these agents in order for a new project. Use `project-auditor` any time to check health.

| Agent | When to run |
|-------|-------------|
| `project-setup` | STEP 1 — ng new, npm install, config files, assets copy |
| `layout-builder` | STEP 2 — app shell (topbar, sidebar, menu, layout components) |
| `core-builder` | STEP 2b — copies shared core (ConfirmDialog, AppDialogService, CommonTable, etc.) |
| `page-starter` | STEP 3 — Dashboard, NotFound pages + pages.routes.ts |
| `auth-builder` | STEP 4 — Login page, auth.routes.ts, app.routes.ts auth guard wiring |
| `project-auditor` | Any time — scans all expected files and reports what's missing |
| `ui-standardizer` | Any time — pass a module path (e.g. `src/app/pages/employee`); audits & fixes every screen to the MEDICO UI standard (tabs, filters w/ Reset+Search, disabled-field detail views, themed action buttons, status dots, `--app-*` tokens) |

---

## 12. Coding Standards & Scaffold Commands

| File | Purpose |
|------|---------|
| `.claude/standards/angular-standards.md` | Full rule set (ARCH / TS / FORM / TMPL / I18N / CSS) — checked by Claude before writing any feature code |
| `.claude/commands/ng-setup.md` | `/ng-setup <FeatureName> <type>` — scaffolds list, form, service, interface, dialog, pipe |
| `.claude/commands/ng-analyze.md` | `/ng-analyze [path]` — scans `src/` (or a folder/file) against all standards rules; outputs violations + summary table |
| `.claude/commands/ng-fix.md` | `/ng-fix [path\|--rule ID\|--all]` — auto-fixes CRITICAL/HIGH violations; reports manual items |
| `.claude/commands/ng-validate.md` | `/ng-validate <file\|folder>` — deep per-file checklist for component, template, form, service, interface |
| `.claude/commands/ng-review.md` | `/ng-review [path]` — pre-PR checklist on staged/changed files; gives READY TO MERGE verdict |

**Rule IDs at a glance:**
- `ARCH-05` — No HttpClient (prototype uses `signal<T[]>([])` only)
- `TS-01` — `standalone: true` + `ChangeDetectionStrategy.OnPush` on every component
- `TS-09` — Use `inject()` — not constructor injection
- `FORM-01` — Validators in TypeScript only, never in HTML
- `TMPL-06` — Use `@if`/`@for`/`@switch` — never `*ngIf`/`*ngFor`
- `CSS-04` — Never import `CommonModule` — use specific imports (`NgClass`, `DatePipe`, etc.)
- `NAV-06` — When a list route (`path: 'foo'`) and a detail route (`path: 'foo/:id'`) share the same path prefix, they **must** be written as a component-less parent with `children:[]` — never as flat siblings. Flat siblings break the topbar breadcrumb trail because Angular only includes the *active* route in the snapshot chain. See rule NAV-06 in `angular-standards.md` for the correct pattern.
- `I18N-03` — Translation key format: `app.<type>.<field>` — the key names the CONTENT of the string, not the screen. All lowercase, dot-separated, **no module/feature name**, **no page/screen context** (hub/detail/list/directory/page/panel/section/common), **no sub-type qualifiers** (tab/text/header/column/toast/tooltip/dialog/status). Type matches the file: `title.json` → `app.title.*`, `label.json` → `app.label.*`, etc. ✅ `app.label.full.name` ❌ `app.label.employee.directory.full.name` (module + page context must be removed).
- `I18N-06` — Never use the old `medico-hrms.` prefix or camelCase segments. ❌ `medico-hrms.admin.header.reportingHierarchy` → ✅ `app.title.reporting.hierarchy`.

---

## 13. PrimeNG v19 Accordion API

PrimeNG 19 replaced `p-accordionTab` with a slot-based API. **Always use the new API — `p-accordionTab` is removed.**

### Import (TypeScript)
```typescript
import { AccordionModule } from 'primeng/accordion';
// Add AccordionModule to the @Component imports array
// Do NOT import individual Accordion, AccordionPanel, AccordionHeader, AccordionContent —
// the Angular compiler cannot statically analyse them; AccordionModule (NgModule) is required.
```

### Single-panel (collapsible filter row)
```html
<p-accordion>
  <p-accordion-panel value="0">
    <p-accordion-header>
      <span class="font-semibold">{{ 'i18n.key' | translate }}</span>
    </p-accordion-header>
    <p-accordion-content>
      <!-- content -->
    </p-accordion-content>
  </p-accordion-panel>
</p-accordion>
```

### Multi-panel (profile card, detail view)
```html
<p-accordion [multiple]="true">
  <p-accordion-panel value="0">
    <p-accordion-header>Panel 1</p-accordion-header>
    <p-accordion-content>...</p-accordion-content>
  </p-accordion-panel>
  <p-accordion-panel value="1">
    <p-accordion-header>Panel 2</p-accordion-header>
    <p-accordion-content>...</p-accordion-content>
  </p-accordion-panel>
</p-accordion>
```

**Rules:**
- Each `p-accordion-panel` must have a unique `value` string (`"0"`, `"1"`, …)
- Use `AccordionModule` (NgModule) — NOT individual named imports
- `[multiple]="true"` on `<p-accordion>` allows multiple panels open at once
- Header text must use `{{ 'i18n.key' | translate }}` — never hardcode English strings

---

## 14. Formatting (IDE-driven — no Prettier)

**Formatting is IDE-driven — there is nothing to run.** Every file is formatted on save by VSCode's built-in **Language Features** formatters (configured per-language in `.vscode/settings.json`): HTML → `vscode.html-language-features`, SCSS/CSS → `vscode.css-language-features`, JSON/JSONC → `vscode.json-language-features`, TS/JS → `vscode.typescript-language-features`.

**Prettier is not used.** There is no `prettier --check`/`--write` step and no PostToolUse formatting hook — do not run Prettier or re-introduce such a hook. HTML format-on-save is disabled and `html.format.preserveNewLines: true` keeps the multi-line element layout (HTML-01) intact; write template markup in that multi-line form directly.

---

## 15. `app-common-edit-table` — The Shared Editable Grid

`src/app/core/shared/common-edit-table/` is the shared editable line-item grid. It is **config-driven only**: you pass `[data]` + `[config]`; the grid renders from the config metadata and reads/writes **plain objects** via `row[field]` (NOT FormControls) in PrimeNG **row-edit** mode (pencil → edit → save/cancel).

> ⚠️ **Keep it standards-compliant.** The template uses `@if`/`@for` control flow (NOT `*ngIf`/`*ngFor` — TMPL-06) so the component imports only `NgClass`, `TitleCasePipe`, `DatePipe`, and `TagModule` (for the `type: 'tag'` cells) — **no `NgIf`/`NgFor`/`CommonModule`**. If you ever reintroduce `*ngIf`/`*ngFor` you must add `NgIf`/`NgFor` back or the branches silently no-op; and `<p-tag>` needs `TagModule` or the whole component fails AOT (`NG8001 'p-tag' is not a known element`). Prefer keeping the `@if`/`@for` form so the standards auto-fixer/formatter leaves it alone.

### 15.1 Usage
```html
<app-common-edit-table
  [data]="lineRows()" [totalRecords]="lineRows().length"
  [config]="MY_CONFIG" [editMode]="!viewMode()" (actionClick)="handleAction($event)">
</app-common-edit-table>
```
```typescript
readonly lineRows = signal<MyRow[]>([]);          // plain rows, each with an `id` (= config.dataKey)
readonly MY_CONFIG = {
  tableId: 'MY_TABLE', dataKey: 'id',
  columns: [
    { field: 'name',  header: 'Name',  readonly: true, width: '30%' },
    { field: 'qty',   header: 'Qty',   type: 'number', min: 0, width: '15%' },
    { field: 'ref',   header: 'Ref',   type: 'dropdown', options: this.refOptions },
    { field: 'due',   header: 'Due',   type: 'datePicker' },
    { field: 'total', header: 'Total', type: 'tag', align: 'right' }, // computed → store on the row
  ],
  actions: [   // per-row buttons; house shape:
    { buttonId: ActionConstant.DELETE, icon: 'pi pi-trash', tooltip: 'Delete',
      size: 'rounded', severity: 'danger',
      class: 'bg-white outlined text-[14px] border-red-300 text-red-600', type: 'BUTTON' },
  ],
};

handleAction(e: { action: string; row: MyRow }): void {
  if (e.action === ActionConstant.SAVE_INIT) {
    e.row.total = e.row.qty * e.row.rate;         // recompute derived columns on save
    this.lineRows.set([...this.lineRows()]);      // re-emit so footer totals()/computed() refresh
  }
  if (e.action === ActionConstant.DELETE) {
    this.lineRows.update(r => r.filter(x => x.id !== e.row.id));
  }
}
```
Add a line with a button OUTSIDE the table: `this.lineRows.update(r => [...r, this.blankRow()])`.

### 15.2 Config contract
(`common-edit-table.component.html` is the source of truth.)
- `dataKey` — field on each row used as the edit key (rows MUST carry it, e.g. `id`).
- `Column`: `{ field, header, width?, align?, readonly?, type?, options?, min?, severityField? }`.
  - `type`: `'string'`/`'number'` = editable input · `'dropdown'` (needs `options: {label,value}[]`) · `'datePicker'` · `'checkbox'` · `'tag'` = display-only `<p-tag>` (value = `row[field]`, severity = `row[severityField]`) · `'badge'` = status pill · `readonly:true` = display text via `app-table-cell`. No `type` + not `readonly` = editable text.
  - **Computed/display columns MUST be `type: 'tag'`, `type: 'badge'`, or `readonly: true`.** A non-readonly column with no matching editable `type` (e.g. a bare `type:'tag'` typo'd as something unhandled) renders **blank** — recompute the stored value in `handleAction` on `SAVE_INIT`.
- `actions: [{ buttonId, icon, severity?, class?, tooltip?, size?, type? }]` → per-row buttons; click emits `actionClick { action: buttonId, row, parentData }`. Use `ActionConstant.DELETE` / `ActionConstant.VIEW` (see `EDIT_TABLE_CONFIG` examples in the real app).
- Other flags seen in the house configs: `ischeckbox`, `manualSave`, `lockField` + `lockedStatuses`, `editableFields`.
- `editMode` (default `true`) shows the edit/save/cancel + action column; pass `false` for read-only views.
- Header strings are **plain English** — config mode does NOT run them through `translate`.
- Config is kept **inline** on the component (like `physical-count`'s `MEDICINE_STOCK_ADJUSTMENT_LIST`), not centralised.

### 15.3 Known limits — plan around these
Because the grid edits plain objects in row-edit mode (not a `FormArray`), it inherently does NOT support:
- ❌ per-cell validators / inline `p-error` messages — do required/min checks at submit instead.
- ❌ dropdown cascades (e.g. medicine→rate auto-fill) — no per-change callback reaches the parent. **Re-derive cascade-dependent values at save/submit** (e.g. look up `medicineName` from `medicineId` when building the payload) so persisted data stays correct.
- ❌ currency/`%`/severity-tag formatting inside cells — computed cells render raw text/number.
- ❌ **live** computed totals — line + footer totals update only on row-**save**, then via `lineRows.set([...])`, not per keystroke.

Keep validation and cascade logic in the component's submit path, not the grid.

**Current usages:** `physical-count`, `grn-entry`, `purchase-form`, `purchase-return-form`, `sales-return-form`, `pos-billing`.
