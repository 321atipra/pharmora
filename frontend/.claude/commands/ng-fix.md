# ng-fix — MEDICO HRMS Standards Auto-Fixer

You are a senior Angular developer applying coding-standards fixes to MEDICO HRMS.

Load rules: `.claude/standards/angular-standards.md`

## Target
$ARGUMENTS

Accepted forms:
- `/ng-fix src/app/pages/leave-management/leave-list.component.ts` — fix one file
- `/ng-fix src/app/pages/leave-management/` — fix entire feature folder
- `/ng-fix --rule TS-02` — fix all instances of one rule across `src/`
- `/ng-fix --rule ARCH-06` — report every hand-rolled UI that should use a shared component
- `/ng-fix --all` — fix all CRITICAL and HIGH auto-fixable violations across `src/`

---

## Fix Procedure

1. **Read** each target file fully before modifying
2. **Identify** all violations
3. **Show a diff preview** for each fix group before applying
4. **Apply** fixes — one rule category at a time
5. **Verify** no business logic changed — only standards compliance enforced

---

## Fix Priority Order

1. `ARCH-05` — HttpClient anywhere (remove; services must use `signal<T[]>([])`)
2. `TS-01` — Add `standalone: true` + `ChangeDetectionStrategy.OnPush`
3. `TS-09` — Replace constructor injection with `inject()` function
4. `TS-02` — Add `takeUntil` pattern + `ngOnDestroy` (only for RxJS `.subscribe()`)
5. `TS-04` — Remove all `console.log / warn / error`
6. `CSS-04` — Replace `CommonModule` with specific imports (`NgClass`, `DatePipe`, etc.)
7. `TMPL-06` — Replace `*ngIf`/`*ngFor`/`*ngSwitch` with `@if`/`@for`/`@switch`
8. `TMPL-01` — Add `track` to all `@for` / add `trackBy` to all `*ngFor`
9. `PRIM-01` — Migrate `p-accordionTab` to new PrimeNG 19 accordion API
10. `TMPL-02` — Move method calls from bindings to component properties
11. `FORM-03` — Add `markAllAsTouched()` guard to submit handlers
12. `FORM-09` — Add `class="w-full"` to all form controls missing it (append, never replace)
13. `FORMAT-01` — **Not a finding.** Formatting is IDE-driven (VSCode format-on-save per `.vscode/settings.json`); Prettier is not used — never run `prettier --write`
14. `ARCH-01` — File too large (requires extraction — do last or prompt for guidance)

---

## Standard Fix Snippets

### TS-01 — Add OnPush + standalone
```typescript
import { ChangeDetectionStrategy } from '@angular/core';
// In @Component:
standalone: true,
changeDetection: ChangeDetectionStrategy.OnPush,
```

### TS-09 — Replace constructor injection with inject()
```typescript
// Before (violation):
constructor(private service: LeaveService, private router: Router) {}

// After (correct):
private readonly service = inject(LeaveService);
private readonly router  = inject(Router);
// Remove constructor entirely if it only had injections
```

### TS-02 — Add takeUntil (only for RxJS subscriptions)
```typescript
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

// Add to class:
private readonly destroy$ = new Subject<void>();

// Wrap each subscribe:
source$.pipe(takeUntil(this.destroy$)).subscribe(val => { ... });

// Add/merge ngOnDestroy:
ngOnDestroy(): void {
  this.destroy$.next();
  this.destroy$.complete();
}
```

### TS-04 — Remove console statements
```
Delete every line matching: console\.log|console\.warn|console\.error
```

### CSS-04 — Replace CommonModule
```typescript
// Before:
import { CommonModule } from '@angular/common';
imports: [CommonModule, ...]

// After — use only what the template actually needs:
import { NgClass, DatePipe, CurrencyPipe } from '@angular/common';
imports: [NgClass, DatePipe, ...]
```

### TMPL-06 — Replace structural directives
```html
<!-- Before: -->
<div *ngIf="show">...</div>
<tr *ngFor="let item of items; trackBy: trackById">

<!-- After: -->
@if (show) { <div>...</div> }
@for (item of items; track item.id) { <tr>...</tr> }
```

> **TMPL-06 exception — `*ngTemplateOutlet`:**
> `*ngTemplateOutlet` has NO Angular control-flow equivalent. **Never replace it.**
> Preserve it exactly as written:
> ```html
> <ng-container *ngTemplateOutlet="myTemplate; context: { $implicit: row }"></ng-container>
> ```

### TMPL-01 — Add track to @for
```html
<!-- Before: -->
@for (item of items) { ... }

<!-- After: -->
@for (item of items; track item.id) { ... }
```

### FORM-03 — Submit guard
```typescript
onSubmit(): void {
  this.form.markAllAsTouched();
  if (this.form.invalid) return;
  // ... proceed
}
```

### FORM-09 — Add `w-full` to form controls

**Auto-fix safe.** For each form control element missing `w-full`:
- If the element has no `class` attribute: add `class="w-full"`
- If the element already has a `class` attribute: append `w-full` to the existing value
- Never remove or overwrite existing CSS classes
- Skip elements with explicit fixed widths (e.g., `style="width: 80px"` or `class="w-8rem"`)

```html
<!-- Before (violation): -->
<p-inputtext formControlName="name" />
<p-select formControlName="dept" [options]="depts" />
<p-textarea formControlName="notes" rows="3" />
<p-inputtext formControlName="code" class="custom-style" />

<!-- After (correct): -->
<p-inputtext formControlName="name" class="w-full" />
<p-select formControlName="dept" [options]="depts" class="w-full" />
<p-textarea formControlName="notes" rows="3" class="w-full" />
<p-inputtext formControlName="code" class="custom-style w-full" />
```

**Applies to:** `p-inputtext`, `p-select`, `p-dropdown`, `p-datepicker`, `p-inputNumber`,
`p-password`, `p-multiSelect`, `p-autoComplete`, `p-treeSelect`, `p-textarea`, `input`, `textarea`

**Shared component rule:** If a violation is inside a shared component in `core/shared/`, fix the shared component only — do NOT add per-page workarounds.

**Fix priority:** After FORM-03, before FORMAT-01 in the fix order.

---

## FORMAT-01 — Formatting (IDE-driven, nothing to run)

**Formatting is IDE-driven — there is nothing to run and nothing to fix here.** Every file is formatted on save by VSCode's built-in **Language Features** formatters (configured per-language in `.vscode/settings.json`): HTML → `vscode.html-language-features`, SCSS/CSS → `vscode.css-language-features`, JSON/JSONC → `vscode.json-language-features`, TS/JS → `vscode.typescript-language-features`. **Prettier is not used** — never run `npx prettier --write`, and do not re-introduce a Prettier hook or check step. FORMAT-01 is not audited by `/ng-analyze`, so there are no FORMAT-01 findings to fix.

HTML element structure is governed by the multi-line element rule (HTML-01) below.

---

## HTML-01 — Multi-line Element Formatting (manual)

Every block element must have its opening tag, content, and closing tag on separate lines. This rule is **manual** — do NOT auto-rewrite entire files. Show the violation and corrected form, then apply on user confirmation.

**Violation (flag with `[MEDIUM] HTML-01`):**
```html
<label for="x">{{ 'app.label.example.key' | translate }}</label>
<span class="text">Some text</span>
<td>{{ item.name }}</td>
```

**Correct form:**
```html
<label for="x">
  {{ 'app.label.example.key' | translate }}
</label>
<span class="text">
  Some text
</span>
<td>
  {{ item.name }}
</td>
```

**Applies to:** `<label>`, `<span>`, `<div>`, `<p>`, `<button>`, `<a>`, `<td>`, `<th>`, `<li>`, `<option>`, `<h1>`–`<h6>`, `<ng-template>`, `<p-button>`, `<p-message>`, `<p-card>`, `<p-dialog>`, and all custom Angular components.

**Exceptions:** Self-closing elements (`<input />`, `<img />`, `<br />`) stay single-line.

> HTML format-on-save is disabled in `.vscode/settings.json` so this multi-line formatting is never auto-reverted.

---

## PRIM-01 — Accordion API Migration (PrimeNG 19)

Replace old `p-accordionTab` (removed in PrimeNG 19) with the new slot-based API.

```html
<!-- Before (invalid in PrimeNG 19): -->
<p-accordion>
  <p-accordionTab header="Section Title">
    content
  </p-accordionTab>
</p-accordion>

<!-- After: -->
<p-accordion>
  <p-accordion-panel value="0">
    <p-accordion-header>
      <span class="font-semibold">{{ 'i18n.key' | translate }}</span>
    </p-accordion-header>
    <p-accordion-content>
      content
    </p-accordion-content>
  </p-accordion-panel>
</p-accordion>
```

TypeScript import — use `AccordionModule` (NgModule), NOT individual named imports:
```typescript
import { AccordionModule } from 'primeng/accordion';
```

For `[multiple]="true"` accordions, assign sequential `value` strings (`"0"`, `"1"`, …) and keep `[multiple]="true"` on `<p-accordion>`.

---

## ARCH-01 — File Split Guide

When a `.ts` file exceeds 1000 lines:
1. Dialog code → `{feature}-dialog.component.ts`
2. Table/column config → `{feature}.constants.ts`
3. Business/calculation logic → `{feature}-helper.service.ts`
4. Remaining: UI wiring, lifecycle hooks, event handlers only

When an `.html` file exceeds 1000 lines:
1. Each `<p-dialog>` content → `{name}-dialog.component.html/ts`
2. Filter/search bar → the shared `<app-common-filters>` (config-driven; do NOT extract a per-feature filter component)
3. Table → the shared `<app-common-table>` (config-driven)

---

## ARCH-06 — Filter bar → `<app-common-filters>`

**Requires review.** When a feature template hand-rolls the filter section — a `request-header accent` "Filters" bar and/or a `grid formgrid` field card with Reset/Search — replace it with the shared component (CLAUDE.md §4.6):

1. In the `.ts`: add a `filters: Record<string, unknown>` model (keys = the old filter vars, `''` for text / `null` for select+date), a `readonly FILTER_FIELDS: FilterField[]` (one entry per control: `text` / `select` with `options` / `date`), and rewrite the filter logic + `search()`/`reset()` to read `this.filters['key']`. Declare option arrays **above** `FILTER_FIELDS`.
2. In the `.html`: replace the whole filter block with `<app-common-filters [fields]="FILTER_FIELDS" [(value)]="filters" (search)="search()" (reset)="reset()"></app-common-filters>`. Export buttons are a **separate** `<app-common-export [buttons] (action)="onExport($event)">` inside the list card wrapper (NOT projected into the filter) — see CLAUDE.md §4.5.
3. Imports: add `CommonFiltersComponent` + `FilterField`; drop `FormsModule`/`InputTextModule`/`SelectModule`/datepicker imports that are now unreferenced.

Present the diff, then apply on confirmation.

---

## CSS-05 — List-page layout → rounded-card wrapper

**Requires review.** When a **list page** still uses the old layout — a `.request-header accent` section header (optionally with action `<p-button>`s) + a bare `<app-common-export>` + `<div class="card">` around `<app-common-table>` — convert it to the rounded-card standard (reference: `supplier-list`, `category-manager`):

1. In the `.html`: DELETE the `.request-header` block; replace the export + `<div class="card">` region with ONE wrapper:
   ```html
   <div [ngClass]="!isMobile ? 'border-round-xl shadow-3 bg-white p-2' : 'p-0 mt-2'">
     <app-common-export [buttons]="buttons" (action)="onExport($event)" [title]="'app.title.…'" [count]="rows().length" />
     <app-common-table … />
   </div>
   ```
2. Header action buttons fold into the export bar: each `<p-button>` becomes an `ExportAction` id in the `buttons` array (`NEW` for Add-New; `LEDGER`/`GRN`/`THREE_WAY_MATCH`/`NEW_PO`/`MARK_ALL_READ` for workflow actions — add a new id to `core/constrains/export.constant.ts` if none fits), routed in `onExport(action: string)` with the toast fallback for real exports.
3. In the `.ts`: add `NgClass` (import + `imports[]`), `LayoutService` + `get isMobile()`, the `buttons` array, and the `onExport(action)` routing. Import `ExportAction`.

Present the diff, then apply on confirmation.

---

## ARCH-06 — Summary / KPI cards → `<app-common-stats>`

**Auto-fix safe (mechanical refactor — no behaviour change).** When a feature template hand-rolls a `grid` of `.common-card` tiles, replace the whole block with the shared component (CLAUDE.md §4.1). This is a faithful 1:1 conversion — same cards, same order, same values.

1. In the `.html`: locate the `<div class="grid ...">` block wrapping the `.common-card` tiles. Each tile has a variant class (`common-card X` / `icon X`), an `<i class="pi ...">`, a `<span>{{ 'app.label.KEY' | translate }}</span>` label, and a `<strong>` value (a signal call, or `&#8377; {{ value() | number:'1.2-2' }}` for money). Replace the ENTIRE block with:
   ```html
   <!-- Summary KPI cards (shared, config-driven) -->
   <app-common-stats [stats]="stats()" />
   ```
2. In the `.ts`: add a `readonly stats = computed<StatCard[]>(() => [ ... ])` reproducing each tile in order — `{ label: '<the i18n key>', value: this.<theSignal>(), icon: '<pi pi-...>', variant: '<variant>' }`. For money tiles pass the RAW numeric signal (no `| number` pipe) and add `currency: true`. Keep the existing count/value signals (they may be referenced elsewhere) — `stats` just reads them.
3. **Variant mapping** — `StatVariant` allows ONLY `primary | secondary | info | danger | success | accent | premium`. Map any non-standard tile colour: `orange`→`accent`, `indigo`→`accent`, `purple`→`premium`, `teal`→`primary`, `warning`→`danger`.
4. **Layout:** the component defaults to 4-up (`col-12 sm:col-6 md:col-3`). If the old grid used a different width (e.g. `md:col-6` for 2-up, `md:col-4` for 3-up), pass `[colClass]="'col-12 md:col-6'"`.
5. Imports: add `CommonStatsComponent` (`@/core/shared/common-stats/common-stats.component`) + `StatCard` (`@/core/interface/common-stat-config`) and put `CommonStatsComponent` in the `@Component` `imports:` array. Ensure `computed` is imported from `@angular/core`. Drop a now-unused `DecimalPipe` import if the money tiles were its only consumer.

Present the diff, then apply.

---

## NAV — Breadcrumb Fixes

### NAV-02 — Add `data.breadcrumb` to route
**Auto-fix safe.** Add `data: { breadcrumb: 'PageTitle' }` to each route missing it. Use the human-readable page name as the breadcrumb value.

```typescript
// Before (violation):
{ path: 'employees/:id', loadComponent: () => import('./employee-hub').then(m => m.EmployeeHubComponent) }

// After:
{ path: 'employees/:id', data: { breadcrumb: 'Employee Hub' }, loadComponent: () => import('./employee-hub').then(m => m.EmployeeHubComponent) }
```

### NAV-01 — Add `<app-breadcrumbs>` to page template
**Auto-fix safe.** Insert `<app-breadcrumbs>` as the first element in the template.
Also add `BreadcrumbsComponent` to the component's `imports` array if not already present.

**Root page (list / hub / dashboard):**
```html
<app-breadcrumbs
  [title]="'app.title.<module>.<page>' | translate"
  [subtitle]="'app.label.<module>.<page>.subtitle' | translate"
/>
```

**Child / detail page:**
```html
<app-breadcrumbs
  [title]="'app.title.<module>.<page>' | translate"
  [subtitle]="'app.label.<module>.<page>.subtitle' | translate"
  [backButton]="true"
  (actionClick)="onBreadcrumbAction($event)"
/>
```

TypeScript import:
```typescript
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
```

### NAV-03 — Add back-button handler to child component
**Auto-fix safe** when handler is straightforward `location.back()`.

```typescript
import { Location } from '@angular/common';
import { ActionConstant } from '@/core/constrains/action-constant';

private readonly location = inject(Location);

onBreadcrumbAction(event: { action: string }): void {
  if (event.action === ActionConstant.GO_BACK) {
    this.location.back();
  }
}
```

Also ensure `Location` is imported from `@angular/common` (no provider needed — it is provided by Angular).

### NAV-04 — Replace hardcoded breadcrumb text with translate
**Auto-fix safe.** Replace `[title]="'Hardcoded Title'"` with `[title]="'app.title.<field>' | translate"`.
Translation key must follow `app.title.<field>` pattern (no module name, no page context, no sub-type qualifiers) and the key must exist in `src/assets/i18n/en/title.json`.

### NAV-05 — Replace hand-rolled breadcrumb
**Requires manual review.** Show the existing markup and the equivalent `<app-breadcrumbs>` usage. Present diff, then apply on confirmation.

### NAV-06 — Convert flat sibling routes to component-less parent + children
**Auto-fix safe.** When `path: 'foo'` (with `loadComponent`) and `path: 'foo/:id'` appear as siblings at the same array level in a routes file, restructure them:

1. Replace both flat entries with a single parent object that has `data.breadcrumb`, NO `loadComponent`, and a `children` array
2. Put the list component under `path: ''` (empty string) as the first child
3. Put the detail component under `path: ':id'` as the second child
4. Preserve all existing `data.breadcrumb` values

```typescript
// Before (NAV-06 violation — flat siblings):
{
  path: 'employees',
  data: { breadcrumb: 'Employee Directory' },
  loadComponent: () => import('./employee/employee-directory/employee-directory').then(m => m.EmployeeDirectoryComponent),
},
{
  path: 'employees/:id',
  data: { breadcrumb: 'Employee Hub' },
  loadComponent: () => import('./employee/employee-hub/employee-hub').then(m => m.EmployeeHubComponent),
},

// After (correct — component-less parent):
{
  path: 'employees',
  data: { breadcrumb: 'Employee Directory' },
  children: [
    {
      path: '',
      loadComponent: () => import('./employee/employee-directory/employee-directory').then(m => m.EmployeeDirectoryComponent),
    },
    {
      path: ':id',
      data: { breadcrumb: 'Employee Hub' },
      loadComponent: () => import('./employee/employee-hub/employee-hub').then(m => m.EmployeeHubComponent),
    },
  ],
},
```

**Why this works:** Angular keeps component-less parent routes in the snapshot tree when a child is active. `AppBreadcrumb` follows `firstChild` — with the parent present, it renders the full trail ("Employee Directory / Employee Hub"). Flat siblings break this because only the active route appears in the chain.

---

## I18N — Translation Key Fixes

### I18N-03 — Remove module names, page context, and sub-type qualifiers
**Auto-fix safe (mechanical part).** The key must name the CONTENT of the string, not the screen. Strip, from between `<type>` and the semantic field:
- **module/feature names** not present in the text: `admin` `mrf` `employee` `candidate` `reports` `dashboard` `salary` `leave`
- **page/screen context**: `hub` `detail` `list` `directory` `page` `panel` `section` `common`
- **sub-type qualifiers**: `.tab.` · `.text.` · `.header.` · `.column.` · `.toast.` · `.tooltip.` · `.dialog.` · `.status.` · `.action.` · `.hint.` · `.msg.`

Keep a word only if it literally appears in the string's text (a heading "Employee Hierarchy" → `app.title.employee.hierarchy`).

```typescript
// Before (violation):
'app.label.employee.directory.emp.code'
'app.label.common.actions'
'app.label.admin.tab.name'

// After (correct):
'app.label.emp.code'
'app.label.actions'
'app.label.name'
```

Steps:
1. Rename the key in `en/*.json` and `hi/*.json`
2. Replace every template/TS reference to the old key with the new key
3. If stripping context collides two keys with DIFFERENT text, keep ONE distinguishing content word (not the module/page name); merge keys that resolve to identical text (I18N-07)

---

### I18N-06 — Rename old-format keys to new standard
**Auto-fix safe.** Two violation patterns to fix:

**A. Old `medico-hrms.` prefix:**
Rename the key everywhere it appears (JSON file + all template/TS references).

Conversion rule:
- `medico-hrms.<module>.<category>.<camelField>` → `app.<category>.<field>`
- pick the `<category>` (title/label/error/placeholder/button) as segment 3
- DROP the module and any page/screen context that is not part of the text (see I18N-03)
- convert camelCase leaf to dot-separated lowercase

```typescript
// Before (violation):
'medico-hrms.admin.header.reportingHierarchy'
// After:
'app.title.reporting.hierarchy'

// Before:
'medico-hrms.employee.directory.column.empCode'
// After:
'app.label.emp.code'

// Before:
'medico-hrms.employee.label.fullName'
// After:
'app.label.full.name'
```

Steps:
1. Identify the old key in the JSON file — note its English value
2. Check if a key with the same English value already exists in the correct new-format file → if yes, use that key (I18N-07 consolidation); if no, create a new key
3. Add the new key to the correct `en/*.json` and `hi/*.json` files
4. Replace every template/TS reference to the old key with the new key
5. Remove the old key from its JSON file

**B. camelCase segments:**
```typescript
// Before:
'app.label.fullName'
// After:
'app.label.full.name'
```
Steps: rename key in `label.json` (and `hi/label.json`), update all references.

---

### I18N-05 — Move key to the correct type file
**Auto-fix safe.** When a `app.title.*` key is found in `label.json` (or any mismatch):
1. Copy the key+value pair to the correct file (`title.json`)
2. Do the same for `hi/` counterpart
3. Update all template/TS references (key string stays the same — only file changes)
4. Delete the key from the wrong file

---

### I18N-07 — Consolidate duplicate values
**Requires manual review.** When two keys resolve to the same English text:
1. Show both keys and their usage locations
2. Recommend which to keep (prefer the more specific or most-used one)
3. On confirmation: update all references to the removed key → canonical key, then delete the removed key from JSON + hi/ file

---

## Auto-fixable vs. Manual

**Auto-fix safe:**
- TS-01 (OnPush + standalone)
- TS-09 (inject() — when injection is straightforward)
- TS-02 (takeUntil pattern — for RxJS subscriptions only)
- TS-04 (remove console)
- CSS-04 (CommonModule → specific imports)
- TMPL-06 (*ngIf/*ngFor → @if/@for)
- TMPL-01 (track/trackBy)
- FORM-03 (markAllAsTouched guard)
- FORM-09 (w-full on form controls — append to existing class, skip fixed-width exceptions)
- PRIM-01 (p-accordionTab → new accordion API)
- NAV-01 (insert `<app-breadcrumbs>` as first element + add `BreadcrumbsComponent` to imports)
- NAV-02 (add `data: { breadcrumb: '...' }` to route definitions)
- NAV-03 (add `[backButton]="true"` + `onBreadcrumbAction` handler with `location.back()`)
- NAV-04 (replace hardcoded breadcrumb text with `| translate` key)
- NAV-06 (flat sibling list+detail routes → component-less parent + children)
- I18N-06 (rename `medico-hrms.*` keys → `app.<type>.*` format; fix camelCase segments)
- I18N-05 (move keys to the correct type file when key prefix doesn't match filename)
- ARCH-06 **stat cards only** (hand-rolled `.common-card` grid → `<app-common-stats [stats]="stats()">`; a faithful 1:1 refactor — see the ARCH-06 stat-cards section above)

**Requires manual review — report but do NOT auto-change:**
- NAV-05 (hand-rolled breadcrumb — show diff, confirm before replacing)
- I18N-07 (duplicate key values — requires choosing the canonical key and updating all references)
- ARCH-01 (file too large — needs architectural decisions)
- ARCH-05 (HttpClient → signals — needs full service rewrite)
- ARCH-06 (hand-rolled UI → shared component — needs correct inputs/outputs wired; **except** the stat-cards sub-case above, which is auto-safe)
- TS-03 (`:any` — needs correct interface definition first)
- TMPL-02 (method-call bindings — needs property refactor)
- TMPL-09 (`<label>` missing `for` — add `for="<controlId>"` matching input `id`; for lists use `[for]="'prefix-' + i"`)
- HTML-01 (inline element content — requires AST-level rewrite; show the violation and correct pattern, then apply on confirmation)
- I18N-01 (hardcoded strings — needs translation key decisions)

### ARCH-06 — Reuse shared component (manual)
For each hand-rolled UI matching the ARCH-06 table in `angular-standards.md`:
1. Name the raw markup found and the MEDICO shared component/pattern that replaces it
2. Show the swap as a guidance diff — map existing bindings to the correct MEDICO pattern
3. Do **not** auto-apply — wiring changes behavior and needs review. Present diff, then apply on confirmation.

> **ARCH-06 — `styleClass` fix also requires SCSS update:**
> When fixing a `<p-table>` that had `class="my-table"` → `styleClass="secondary-table"`,
> also update the component SCSS: rename `.my-table { ... }` to `:host ::ng-deep .secondary-table { ... }`.
> The SCSS selector MUST match the `styleClass` value.

> **ARCH-06 — shared table wrapper exception:**
> `common-table.component.html` and `common-edit-table.component.html` are the MEDICO shared table
> wrappers. They ARE allowed to use `<p-table>` directly.
> All other feature templates must use a shared table component — NOT raw `<p-table>` / `<table>`
> (having `secondary-table` does NOT exempt a raw feature `<p-table>`). Route by editability:
> - **Editable** table (any of `editMode="row"`, `pEditableRow`, `pInitEditableRow`, `pSaveEditableRow`,
>   `p-cellEditor`, `formArrayName`, or `class="line-table"`) → **`<app-common-edit-table>`** in
>   config mode (`[data]`/`[config]` + `(actionClick)`; see CLAUDE.md §15). An edit-mode table is
>   NEVER `<app-common-table>`.
> - **Read-only** table → **`<app-common-table>`**.
>
> Converting a raw table → shared component is NOT auto-applied (it rewrites the row model: `FormArray`
> → plain `signal<Row[]>()`, per-cell markup → `config.columns`). Present the swap as a guidance diff
> and apply on confirmation.

> **ng-template inline note:**
> When replacing `*ngIf` / `*ngFor` inside `<ng-template>` blocks, inline the markup at
> each `ng-template` usage site using `@if` / `@for`. Remove the named `<ng-template #name>`
> if it was only used once. If it was shared at multiple sites, convert it to a child component.

---

## Output

```
## Fix Summary — MEDICO HRMS
Fixed N violations in X file(s):
  TS-09 (inject()):            N fixes in src/app/pages/.../...component.ts
  TS-01 (OnPush):              N fixes
  TMPL-06 (@if/@for):          N fixes in ...component.html
  TMPL-01 (track):             N fixes
  TS-04 (console):             N fixes across N files
  CSS-04 (CommonModule):       N fixes

Needs manual attention:
  ARCH-01: N files exceed 1000 lines — split required
  ARCH-06: N hand-rolled UI elements should use MEDICO shared components
  TS-03:   N :any types need interface definition
  I18N-01: N hardcoded strings need translation keys
```
