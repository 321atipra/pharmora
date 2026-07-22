# Angular Coding Standards — MEDICO HRMS
<!-- Rule IDs used by ng-setup, ng-analyze, ng-fix commands -->
<!-- PROTOTYPE: no HttpClient, no backend — all services use in-memory signals -->

## Rule Severity
CRITICAL = fix immediately | HIGH = fix before feature complete | MEDIUM = same sprint | LOW = refactor pass

---

## ARCH — Architecture Rules

| ID | Sev | Rule |
|----|-----|------|
| ARCH-01 | CRITICAL | Max 1000 lines per `.ts` OR `.html` file |
| ARCH-02 | HIGH | Feature components in `pages/<feature>/` only; reusable in `core/shared/` only |
| ARCH-03 | HIGH | Interfaces in `core/interface/` — not inline in components |
| ARCH-04 | HIGH | New feature pages must be lazy-loaded under `pages/<feature>/` with a `<feature>.routes.ts` |
| ARCH-05 | CRITICAL | No `HttpClient` anywhere — prototype uses in-memory signals only |
| ARCH-06 | HIGH | Reuse MEDICO shared components before building custom UI |
| ARCH-07 | MEDIUM | Constants/enums in `core/constrains/` — not inline in components |

**ARCH-06 — MEDICO HRMS shared components (reuse-before-build):**

| Need | Use this | Never hand-roll |
|------|----------|-----------------|
| Read-only data table / list | `<app-common-table>` | Raw `<table>` or raw `<p-table>` in feature templates |
| **Editable** line-item grid (row-edit, editable cells, per-row delete) | `<app-common-edit-table>` (config mode) | Raw `<p-table editMode="row">` / `<table class="line-table">`; an editable table is NEVER `<app-common-table>` |
| **Hierarchical / master-detail** data (parent rows that reveal children) | `<app-common-table>` with `hasAccordian: true` + `[rowExpansionTemplate]` (see `category-manager` — parent rows expand to a child `<app-common-table>`) | Raw `<p-treeTable>` / `<p-table>` in a feature template |
| List **filter bar** (collapsible Filters header + field grid + Reset/Search) | `<app-common-filters [fields]="FILTER_FIELDS" [(value)]="filters" (search)="search()" (reset)="reset()">` — config-driven; `FilterField[]` from `core/interface/common-filter-config.ts`. Accordion header; `select` fields use `app-wrap-select`; every field needs a `placeholder`. | Hand-rolled `request-header accent` + `grid formgrid` filter card |
| Confirm / delete / action dialog | `AppDialogService.open(ConfirmDialogComponent, ...)` | Raw `<p-dialog>` |
| Select / dropdown in a form | `app-wrap-select` with `formControlName` | Raw `<p-select>` in forms |
| Multi-select in a form | `app-wrap-multi-select` with `formControlName` | Raw `<p-multiSelect>` in forms |
| Date picker in a form | `app-wrap-datepicker` with `formControlName` | Raw `<p-datePicker>` in forms |
| Summary / KPI stat-card row | `<app-common-stats [stats]="stats()">` — config-driven; `StatCard[]` from `core/interface/common-stat-config.ts` (see CLAUDE.md §4.1) | Hand-rolled `.common-card`/`.icon` grid in a feature template |
| **List-page card** (export bar + table region on a list screen) | `<div [ngClass]="!isMobile ? 'border-round-xl shadow-3 bg-white p-2' : 'p-0 mt-2'">` wrapping `<app-common-export>` + `<app-common-table>`. TS needs `NgClass` + a `LayoutService`-backed `get isMobile()`. | `.request-header accent` section header on a list page (removed from the list standard); `<div class="card">` around the list table |
| Section header on **form / detail** pages | `.request-header.accent` (still the standard there) | Custom header div |
| **Export / action bar** (Excel/PDF/CSV + page actions row above a list table) | `<app-common-export [buttons]="ids" [title]="titleKey" [count]="rows().length" (action)="onExport($event)">` — config-driven; `[buttons]` is an `ExportAction[]` id array resolved via `EXPORT_BUTTON_MAP` (`core/constrains/export.constant.ts`); optional `[title]`/`[count]` render the titled header above the table (see CLAUDE.md §4.5). Page-level actions (Add New, Ledger, GRN, Three-Way Match, Mark All Read, …) are ids in the same array — `NEW`/`NEW_PO`/`LEDGER`/`GRN`/`THREE_WAY_MATCH`/`MARK_ALL_READ`; route them in `onExport(action)`. Add new action ids to `export.constant.ts`, never hand-roll a header `<p-button>` row. | Hand-rolled `.icon-btn` `<button>`s in a feature template; `p-button excel-outline` style; page-action `<p-button>`s in a `.request-header` on a list page |
| Page breadcrumb | `app-breadcrumbs` component (see NAV rules) | Raw breadcrumb markup |
| Loading overlay | `app-custom-loader` (singleton — placed once in app root) | Per-page spinners |
| Status badge colors | `getStatusColorClass(status)` from `core/shared/utils/status-color.util.ts` | Inline color logic |

**ARCH-06 exception — shared table component files:**
`common-table.component.html` and `common-edit-table.component.html`
(in `src/app/core/shared/`) are the MEDICO shared table wrappers.
They ARE permitted to use `<p-table>` directly.
Do NOT flag these files for ARCH-06. All feature templates must use the matching `<app-common-*>` wrapper.

**ARCH-06 exception — `role-permission-matrix`:** this component keeps a raw `<p-table>` by design.
It is an always-editable permission matrix (permissions × N roles) where every cell is a `p-checkbox`
bound to a nested dynamic path (`row.roles[roleCode]`) and the whole grid is committed with one Save.
`<app-common-edit-table>` cannot express this (it gates editing behind per-row pencil mode, renders
non-edited checkbox cells as static icons, drops checkboxes on mobile, and only binds flat `row[field]`),
so converting would degrade bulk-toggle to row-by-row and break mobile. Do NOT flag it for ARCH-06.

**ARCH-06 — editable line-item grids use `<app-common-edit-table>`:**
Editable line-item grids (rows with editable qty/rate/dropdown cells, per-row delete, computed
line/footer totals) must use the shared **`<app-common-edit-table>`** in its **config mode** —
NOT a raw `<p-table editMode="row">` / `<table class="line-table">` in the feature.
Read-only feature lists use `<app-common-table>` (config-driven; see CLAUDE.md §4.3) — a raw
`<p-table>` in a feature is an ARCH-06 violation even with `styleClass="secondary-table"`.
Editable grids use `<app-common-edit-table>`. See **CLAUDE.md §15** for the full config contract.

Config-mode usage — the feature passes a plain-object row array + a metadata `config`; the shared
component renders the editable grid in PrimeNG row-edit mode:

```html
<app-common-edit-table
  [data]="lineRows()" [totalRecords]="lineRows().length"
  [config]="LINES_CONFIG" [editMode]="!viewMode()" (actionClick)="handleAction($event)">
</app-common-edit-table>
```
```typescript
readonly lineRows = signal<LineRow[]>([]);           // plain rows, each with `id` (= config.dataKey)
readonly LINES_CONFIG = {
  tableId: 'LINES', dataKey: 'id',
  columns: [
    { field: 'medicineName', header: 'Medicine', readonly: true },
    { field: 'qty',   header: 'Qty',   type: 'number', min: 0 },
    { field: 'total', header: 'Total', type: 'tag', align: 'right' }, // computed → recompute on save
  ],
  actions: [{ buttonId: ActionConstant.DELETE, icon: 'pi pi-trash', tooltip: 'Delete',
    severity: 'danger', class: 'bg-white outlined text-[14px] border-red-300 text-red-600', type: 'BUTTON' }],
};
```
Recompute derived columns in `handleAction` on `ActionConstant.SAVE_INIT` (then `lineRows.set([...])`),
handle `ActionConstant.DELETE` by filtering `lineRows` by `row.id`, and add rows via a button OUTSIDE
the table. Validation/cascades that config mode can't do live are re-derived at submit (see CLAUDE.md §15.3).
Totals/footer boxes stay as sibling markup in the feature template (outside the component).

**Split strategy when ARCH-01 violated:**
- `.ts` > 1000 lines: extract dialog → dialog component; table config → constants file; business logic → service
- `.html` > 1000 lines: each dialog → child component; filter bar → separate component; table → shared table config

---

## TS — TypeScript Rules

| ID | Sev | Rule |
|----|-----|------|
| TS-01 | CRITICAL | All components: `standalone: true` AND `ChangeDetectionStrategy.OnPush` |
| TS-02 | HIGH | Every `.subscribe()` must use `takeUntil(this.destroy$)`; component implements `OnDestroy` |
| TS-03 | HIGH | No `: any` — typed interfaces for all inputs, outputs, form values, and service returns |
| TS-04 | HIGH | No `console.log / console.warn / console.error` in non-test code |
| TS-05 | CRITICAL | Services use `signal<T[]>([])` for state — return plain values, not Observables |
| TS-06 | HIGH | No nested subscriptions — use `switchMap` / `forkJoin` / `combineLatest` |
| TS-07 | MEDIUM | Methods max 30–40 lines — split into focused private helpers |
| TS-08 | MEDIUM | No hardcoded status/type strings — use enums from `core/constrains/` |
| TS-09 | HIGH | Use `inject()` function — not constructor parameter injection |
| TS-10 | LOW | All services `providedIn: 'root'` with `@Injectable` |

**TS-03 exception — framework-mandated `: any` in `core/shared` generic components:**
Feature code (`src/app/pages/**`) must be **100% free of `: any`** — no exceptions there.
Inside the shared/generic components in `src/app/core/shared/**`, `: any` is permitted **only** for
the two cases below, because a concrete type is either impossible or dictated by Angular/PrimeNG.
Do NOT flag these; do NOT use them as a licence to write `any` anywhere else.
1. **`ControlValueAccessor` members** in the `wrap-*` form wrappers: `writeValue(v: any)`,
   `registerOnChange(fn: any)`, `registerOnTouched(fn: any)`, and the bound control `value: any` —
   these signatures are the Angular CVA interface contract.
2. **Framework event / untyped-config pass-through params** in the shared table components
   (`common-table` / `common-edit-table` / `table-cell` / `common-tab-view`): PrimeNG lazy-load /
   paginator / menu event bags (`lazyLoadEvent`, `onPageChange(event)`, `onMenuItemClick`,
   `handleActionClick`), the metadata-driven `config`, and `parentData` pass-throughs — there is no
   single correct concrete type, and the shared tables are already generic over their **row** type
   `<T>` (row-level data/emitters ARE typed). Prefer `unknown` or `Record<string, any>` casts where
   they don't cascade; keep `any` only where they would.

**Service pattern (prototype — signals, no HttpClient):**
```typescript
import { Injectable, signal } from '@angular/core';
import { Feature, CreateFeatureRequest } from '../interface/feature.interface';

@Injectable({ providedIn: 'root' })
export class FeatureService {
  private _items = signal<Feature[]>([
    { id: 1, name: 'Sample', status: 'Active' },
  ]);
  private nextId = 2;

  getAll(): Feature[]                              { return this._items(); }
  getById(id: number): Feature | undefined         { return this._items().find(i => i.id === id); }
  create(payload: CreateFeatureRequest): void {
    this._items.update(items => [...items, { ...payload, id: this.nextId++, status: 'Pending' }]);
  }
  update(id: number, payload: Partial<CreateFeatureRequest>): void {
    this._items.update(items => items.map(i => i.id === id ? { ...i, ...payload } : i));
  }
  delete(id: number): void {
    this._items.update(items => items.filter(i => i.id !== id));
  }
}
```

**takeUntil pattern (only for RxJS — e.g. Router events, form.valueChanges):**
```typescript
private readonly destroy$ = new Subject<void>();

ngOnInit(): void {
  this.form.valueChanges
    .pipe(takeUntil(this.destroy$))
    .subscribe(val => { ... });
}

ngOnDestroy(): void {
  this.destroy$.next();
  this.destroy$.complete();
}
```

**inject() pattern (required — no constructor injection):**
```typescript
export class FeatureListComponent {
  private readonly service = inject(FeatureService);
  private readonly router  = inject(Router);
  private readonly messageService = inject(MessageService);
}
```

**Naming conventions:**
| Type | Convention | Example |
|------|-----------|---------|
| Component class | PascalCase + Component | `LeaveListComponent` |
| Service class | PascalCase + Service | `LeaveManagementService` |
| Interface | PascalCase noun | `Leave`, `CreateLeaveRequest` |
| File name | kebab-case | `leave-list.component.ts` |
| Route path | kebab-case | `leave-management/list` |
| Enum / constants | kebab-case file | `status.enum.ts`, `action-constant.ts` |

---

## FORM — Reactive Forms Rules

| ID | Sev | Rule |
|----|-----|------|
| FORM-01 | CRITICAL | Validators in TypeScript only — no `required` / `minlength` / `pattern` in HTML |
| FORM-02 | HIGH | Use `hasError(field, errorKey)` helper — no inline `?.errors?.["x"]` in template |
| FORM-03 | HIGH | Call `this.form.markAllAsTouched()` before validity check; return early if invalid |
| FORM-04 | HIGH | Reset: `form.reset()` + `markAsPristine()` + `markAsUntouched()` |
| FORM-05 | MEDIUM | Use `patchValue` for edit pre-fill; `setValue` only when setting all controls |
| FORM-06 | MEDIUM | No `[disabled]="condition"` in HTML — use `control.disable() / enable()` in TypeScript |
| FORM-07 | MEDIUM | Cross-field validators at `FormGroup` level, not per-control |
| FORM-08 | MEDIUM | Dynamic fields use `FormArray` / `addControl()` / `removeControl()` |
| FORM-09 | HIGH | All form controls must have `class="w-full"` — append to existing `class`; omit only when design specifies a fixed width |
| FORM-10 | LOW | Required labels use `.required-field` CSS class — no hardcoded `*` |

**hasError helper:**
```typescript
hasError(field: string, error: string = 'required'): boolean {
  const control = this.form.get(field);
  return !!control && control.hasError(error) && (control.dirty || control.touched);
}
```

**Submit guard:**
```typescript
onSubmit(): void {
  this.form.markAllAsTouched();
  if (this.form.invalid) return;
  this.service.create(this.form.value);
  this.messageService.add({ severity: 'success', summary: 'Saved' });
}
```

**FORM-09 — full-width form controls:**
```html
<!-- ✅ correct — w-full on every control -->
<p-inputtext formControlName="name" class="w-full" />
<p-select formControlName="dept" [options]="depts" class="w-full" />
<p-textarea formControlName="notes" class="w-full" rows="3" />
<p-multiSelect formControlName="skills" [options]="skills" class="w-full" />

<!-- ❌ violation — missing w-full -->
<p-inputtext formControlName="name" />
<p-select formControlName="dept" [options]="depts" />

<!-- ✅ append when class already exists — do NOT replace existing classes -->
<p-inputtext formControlName="name" class="custom-style w-full" />
```
Applies to: `input`, `textarea`, `p-inputtext`, `p-textarea`, `p-select`, `p-dropdown`,
`p-datepicker`, `p-inputNumber`, `p-password`, `p-multiSelect`, `p-autoComplete`, `p-treeSelect`,
and any other form input component.
Only omit `w-full` when the design explicitly specifies a fixed or custom width.

---

## TMPL — HTML Template Rules

| ID | Sev | Rule |
|----|-----|------|
| TMPL-01 | CRITICAL | `trackBy` on every `@for` — function defined in component `.ts` |
| TMPL-02 | HIGH | No method calls in bindings — compute in component, bind to property |
| TMPL-03 | HIGH | No hardcoded UI text — all user-facing strings via `\| translate` pipe |
| TMPL-04 | HIGH | No `[disabled]` on reactive form controls — use `control.disable()` in TypeScript |
| TMPL-05 | MEDIUM | Use `async` pipe for observables where applicable |
| TMPL-06 | MEDIUM | Use `@if` / `@for` / `@switch` — NOT `*ngIf` / `*ngFor` / `*ngSwitch` (exception: `*ngTemplateOutlet` has no equivalent — preserve it) |
| TMPL-07 | MEDIUM | No deeply nested HTML — break into child components before nesting > 4 levels |
| TMPL-08 | LOW | 2-space indentation, consistent formatting |
| TMPL-09 | HIGH | Every `<label>` must have a `for` attribute matching its input `id` |

**trackBy pattern:**
```html
@for (item of items; track item.id) {
  <tr> ... </tr>
}
```
```typescript
// Or with *ngFor legacy:
trackById(_: number, item: { id: any }): any { return item.id; }
```

**TMPL-09 — label `for` (accessibility):**
```html
<!-- ✅ correct -->
<label class="required-field" for="staffName">Staff Name</label>
<p-inputtext id="staffName" formControlName="staffName" class="w-full" />

<!-- ❌ violation -->
<label class="required-field">Staff Name</label>
<p-inputtext formControlName="staffName" class="w-full" />
```

---

## I18N — Internationalisation Rules

| ID | Sev | Rule |
|----|-----|------|
| I18N-01 | HIGH | All user-facing text in translation file — no hardcoded strings in HTML or TypeScript |
| I18N-02 | HIGH | Toast/message calls use `translateService.instant(key)` — not string literals |
| I18N-03 | HIGH | Key format: `app.<type>.<field>` — the key names WHAT the string says, not WHERE it is used. All lowercase, dot-separated, no camelCase, no hyphens, no module/feature name, no page/screen context, no sub-type qualifiers |
| I18N-04 | MEDIUM | Dynamic values use `{{count}}` placeholders — not string concatenation |
| I18N-05 | HIGH | Keys live in the correct type file: titles → `title.json`, labels → `label.json`, errors → `error.json`, placeholders → `placeholder.json`, buttons → `button.json` |
| I18N-06 | HIGH | Never use the old `medico-hrms.` prefix or camelCase leaf names — these keys will not resolve |
| I18N-07 | MEDIUM | Before adding a new key, search for an existing key with the same text/meaning and reuse it — no duplicate values |

**Key format — correct vs. violation:**
```typescript
// ✅ correct — app.<type>.<field> ; the key names the CONTENT, not the screen
'app.title.reporting.hierarchy'   // title text is "Reporting Hierarchy"
'app.label.full.name'             // a "Full Name" field on ANY screen
'app.error.from.date.required'
'app.placeholder.position'
'app.button.save'
'app.title.add.department'

// ❌ I18N-06 violations — old format, will NOT resolve
'medico-hrms.admin.header.reportingHierarchy'
'medico-hrms.mrf.list.header.title'
'medico-hrms.employee.label.fullName'

// ❌ I18N-03 violations — module name, page/screen context, or sub-type qualifier present
'app.label.employee.directory.full.name' // module + page context → 'app.label.full.name'
'app.label.candidate.hub.full.name'      // module + page context → 'app.label.full.name'
'app.label.common.actions'               // 'common' is noise    → 'app.label.actions'
'app.label.mrf.detail.emp.code'          // module + page context → 'app.label.emp.code'
'app.label.admin.tab.employee.hierarchy' // module + sub-type     → 'app.label.employee.hierarchy'
'app.label.admin.column.name'            // module + sub-type     → 'app.label.name'
```

**Key naming rules:**
- Prefix is always `app`
- Second segment is the **type** matching the JSON file: `title` · `label` · `error` · `placeholder` · `button`
- Remaining segments: `<field>` only — the semantic content of the string, all lowercase, words separated by dots
- **Name the content, not the location** — the key describes WHAT the text says, never WHERE it is shown. Keep a word only if it literally appears in the string.
- **No module/feature name** — do not include the Angular module/feature (e.g. `admin`, `mrf`, `employee`, `candidate`, `reports`, `dashboard`, `salary`, `leave`) unless that word is part of the actual text
- **No page/screen context** — do not include screen/section words: `hub`, `detail`, `list`, `directory`, `page`, `panel`, `section`, `common`
- **No sub-type qualifiers** — words like `tab`, `text`, `header`, `column`, `toast`, `tooltip`, `dialog`, `status`, `action`, `hint`, `msg` must not appear between type and field
- No camelCase, no underscores, no hyphens anywhere in the key
- Because keys are content-based, the same label is shared across screens — search before adding a new one (see I18N-07)

**File → key type mapping:**

| File | Key type | Use for |
|------|----------|---------|
| `src/assets/i18n/en/title.json` | `app.title.*` | Page titles, section headings, dialog headers |
| `src/assets/i18n/en/label.json` | `app.label.*` | Form field labels, column headers, descriptive text |
| `src/assets/i18n/en/error.json` | `app.error.*` | Validation errors, failure messages |
| `src/assets/i18n/en/placeholder.json` | `app.placeholder.*` | Input placeholder text |
| `src/assets/i18n/en/button.json` | `app.button.*` | Button labels, action links |

Hindi equivalents live in `src/assets/i18n/hi/`. Both files must be updated simultaneously when adding a new key.

**Duplicate handling:**
- Before creating a key, grep `src/assets/i18n/en/` for the English value — if it already exists under any key, reuse that key
- If duplicate keys are found: pick the most semantically correct one, remove the others, update all template references

**Adding a new file type:** create `en/{name}.json` + `hi/{name}.json`, add `"{name}"` to `src/assets/i18n/manifest.json`.

---

## CSS — MEDICO Design Rules

| ID | Sev | Rule |
|----|-----|------|
| CSS-01 | HIGH | Use MEDICO CSS classes — `.common-card`, `.request-header.accent`, `.secondary-table`, `.icon-btn`; on `<p-table>` use `styleClass="secondary-table"` (not `class=`); component SCSS must use `:host ::ng-deep .secondary-table {` |
| CSS-02 | HIGH | Use CSS custom properties in component SCSS — `color: var(--app-primary)` not `#14b8a6` |
| CSS-03 | HIGH | Never override global input/button styles in component SCSS |
| CSS-04 | HIGH | Use specific imports — `NgClass`, `DatePipe`, etc. NEVER import `CommonModule` |
| CSS-05 | MEDIUM | Component SCSS only for styles that cannot be done with Tailwind/PrimeFlex utilities |

**Color reference (use CSS vars):**
`--app-primary` · `--app-secondary` · `--app-info` · `--app-danger` · `--app-success` · `--app-accent` · `--app-premium` · `--app-warning`

---

## NAV — Navigation / Breadcrumb Rules

| ID | Sev | Rule |
|----|-----|------|
| NAV-01 | HIGH | Every page-level template must begin with `<app-breadcrumbs [title]="..." />` |
| NAV-02 | HIGH | Route definitions must include `data: { breadcrumb: '...' }` metadata |
| NAV-03 | HIGH | Child/detail routes must set `[backButton]="true"` on `<app-breadcrumbs>` and handle `(actionClick)` to navigate back |
| NAV-04 | MEDIUM | Breadcrumb `title` and `subtitle` must use `\| translate` — never hardcoded English strings |
| NAV-05 | HIGH | Never hand-roll breadcrumb markup — always use `<app-breadcrumbs>`; enhance the shared component if new behaviour is needed |
| NAV-06 | HIGH | When a list route (`path`) and its detail route (`path/:id`) both exist, the detail must be a `children` entry under the list (component-less parent). Flat siblings break the topbar breadcrumb trail. |
| NAV-07 | INFO | `<app-breadcrumbs>` is **mobile-only by design** — its `.balance-header` is hidden at ≥ 992px (the layout `$breakpoint`) because the desktop topbar shows the `app-breadcrumb` trail instead. Do NOT wrap `<app-breadcrumbs>` in per-page responsive markup or duplicate the title on desktop; the shared component owns this. The `[backButton]` is part of that block, so it is also desktop-hidden — desktop forms rely on their own Cancel/action-row buttons for back navigation. |

**What counts as a "page-level" component:**
Any component loaded by a route (registered in `*.routes.ts` via `loadComponent`). Dialog components, tab-panel sub-components, and shared utility components are excluded.

**Root page pattern (no back button):**
```html
<!-- List / hub / dashboard pages — first element in the template -->
<app-breadcrumbs
  [title]="'app.title.mrf.list' | translate"
  [subtitle]="'app.title.mrf.list.subtitle' | translate"
/>
```

**Child / detail page pattern (back button required):**
```html
<!-- Detail, edit, view pages — first element in the template -->
<app-breadcrumbs
  [title]="'app.title.mrf.detail' | translate"
  [subtitle]="'app.title.mrf.detail.subtitle' | translate"
  [backButton]="true"
  (actionClick)="onBreadcrumbAction($event)"
/>
```
```typescript
// In the component class:
import { Location } from '@angular/common';
import { ActionConstant } from '@/core/constrains/action-constant';

private readonly location = inject(Location);

onBreadcrumbAction(event: { action: string }): void {
  if (event.action === ActionConstant.GO_BACK) {
    this.location.back();
  }
}
```

**Route metadata requirement (NAV-02) and nesting requirement (NAV-06):**
```typescript
// ✅ correct — nested parent-child with data.breadcrumb on both levels
// Topbar breadcrumb trail: "MRF Hub / MRF Detail"
{
  path: 'mrf',
  data: { breadcrumb: 'MRF Hub' },           // component-less parent — no loadComponent
  children: [
    {
      path: '',
      loadComponent: () => import('./mrf/mrf-list/mrf-list').then(m => m.MrfListComponent)
    },
    {
      path: ':id',
      data: { breadcrumb: 'MRF Detail' },
      loadComponent: () => import('./mrf/mrf-detail/mrf-detail').then(m => m.MrfDetailComponent)
    },
  ],
},

// ❌ NAV-06 violation — flat siblings; topbar breadcrumb only shows "MRF Detail", not the full trail
{
  path: 'mrf',
  data: { breadcrumb: 'MRF Hub' },
  loadComponent: () => import('./mrf/mrf-list/mrf-list').then(m => m.MrfListComponent)
},
{
  path: 'mrf/:id',
  data: { breadcrumb: 'MRF Detail' },
  loadComponent: () => import('./mrf/mrf-detail/mrf-detail').then(m => m.MrfDetailComponent)
},

// ❌ NAV-02 violation — missing data.breadcrumb
{ path: 'mrf', loadComponent: () => import('./mrf/mrf-list/mrf-list').then(m => m.MrfListComponent) }
```

**How component-less parent routes work:**
- The parent route has `data.breadcrumb` and `children:[]` but NO `loadComponent`
- Both children (`""` and `":id"`) render directly into the nearest ancestor `<router-outlet>`
- Angular keeps the parent in the snapshot tree, so `AppBreadcrumb` sees the full chain
- `""` (empty-path child) handles `/mrf`; `":id"` child handles `/mrf/123`
- This pattern is required whenever a trail like "Parent / Child" is needed in the topbar

**Shared component import (in any component that uses `<app-breadcrumbs>`):**
```typescript
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
// Add BreadcrumbsComponent to @Component imports array
```

**Child vs. root detection:**
- Root page: route `path` has no dynamic segment (`:id`, `:slug`, etc.) AND is a top-level list/hub/dashboard
- Child page: route `path` contains a dynamic segment OR the page is a detail/edit/create view navigated from another page
- When in doubt: if a user reaches this page by clicking on a row/card in a list view, it is a child page and needs `[backButton]="true"`

---

## Pre-Submission Checklist

```
☐ No .ts or .html file > 1000 lines                              (ARCH-01)
☐ All components: standalone:true + ChangeDetectionStrategy.OnPush (TS-01)
☐ All services use signal<T[]>([]) — no HttpClient               (TS-05 / ARCH-05)
☐ inject() used — no constructor parameter injection              (TS-09)
☐ No :any types — typed interfaces for all properties             (TS-03)
☐ No console.log / warn / error                                   (TS-04)
☐ All .subscribe() wrapped with takeUntil(destroy$)               (TS-02)
☐ No hardcoded status/type strings — use core/constrains/ enums   (TS-08)
☐ Reactive Forms only — validators in TypeScript not HTML         (FORM-01)
☐ hasError() helper for validation display                        (FORM-02)
☐ form.markAllAsTouched() before submit                           (FORM-03)
☐ All form controls have class="w-full" (append, never replace)   (FORM-09)
☐ @for used (not *ngFor); trackBy present on every loop           (TMPL-01 / TMPL-06)
☐ No method calls in template bindings                            (TMPL-02)
☐ No hardcoded text in HTML — all via | translate                 (TMPL-03 / I18N-01)
☐ Every <label> has a for attribute matching its input id          (TMPL-09)
☐ Every routed page starts with <app-breadcrumbs [title]="..." />  (NAV-01)
☐ Every route has data: { breadcrumb: '...' } metadata            (NAV-02)
☐ Detail/child pages have [backButton]="true" + (actionClick) handler (NAV-03)
☐ Breadcrumb title/subtitle use | translate — no hardcoded text   (NAV-04)
☐ List + detail routes nested (component-less parent + children)  (NAV-06)
☐ MEDICO shared components used — no hand-rolled table/select/dialog (ARCH-06)
☐ CSS custom properties used in SCSS — no raw hex                 (CSS-02)
☐ Required labels use .required-field class                       (FORM-10)
☐ Interfaces in core/interface/ — not inline                      (ARCH-03)
☐ Constants/enums in core/constrains/ — not inline                (ARCH-07)
```
