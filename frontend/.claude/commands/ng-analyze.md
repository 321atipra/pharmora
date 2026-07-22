# ng-analyze — MEDICO HRMS Standards Audit

You are a senior Angular architect auditing MEDICO HRMS for coding-standards compliance.

Load rules: `.claude/standards/angular-standards.md`

## Scope
$ARGUMENTS — if empty, analyze entire `src/` directory.

Accepted forms:
- `/ng-analyze` — full `src/` audit
- `/ng-analyze src/app/pages/leave-management/` — one feature folder
- `/ng-analyze src/app/pages/leave-management/leave-list.component.ts` — single file

---

## Step 1 — File Size (ARCH-01)

List every `.ts` and `.html` file exceeding 1000 lines.
Flag each as **[CRITICAL] ARCH-01**.

---

## Step 2 — Component Checks (`*.component.ts`)

For each component in scope:

| Check | Detect | Rule |
|-------|--------|------|
| Missing `standalone: true` | no `standalone: true` in `@Component` | TS-01 |
| Missing OnPush | no `ChangeDetectionStrategy.OnPush` | TS-01 |
| Constructor injection | `constructor(` with injected parameters (not `inject()`) | TS-09 |
| subscribe without takeUntil | `.subscribe(` not preceded by `.pipe(takeUntil` | TS-02 |
| Missing ngOnDestroy | has `.subscribe(` but no `ngOnDestroy` | TS-02 |
| `: any` type | `: any` not in a comment | TS-03 |
| console statements | `console\.log\|console\.warn\|console\.error` | TS-04 |
| HttpClient in component | `HttpClient` injected anywhere | ARCH-05 |
| Nested subscribe | `.subscribe(` inside another `.subscribe(` block | TS-06 |
| Method too long | any method body exceeds ~40 lines | TS-07 |
| Hardcoded status string | `=== '(APPROVED\|REJECTED\|ACTIVE\|PENDING\|INACTIVE)'` | TS-08 |
| CommonModule imported | `CommonModule` in imports array | CSS-04 |

> **TS-03 exception — framework-mandated `: any` in `core/shared`:**
> Flag EVERY `: any` in feature code (`src/app/pages/**`) — zero tolerance there.
> Do NOT flag the two framework-mandated cases inside `src/app/core/shared/**`:
> (1) `ControlValueAccessor` members in the `wrap-*` wrappers — `writeValue(v: any)`,
> `registerOnChange`, `registerOnTouched`, `value: any` (the Angular CVA interface contract); and
> (2) PrimeNG event / untyped-`config` / `parentData` pass-through params in the shared table
> components (`common-table`/`common-edit-table`/`table-cell`/`common-tab-view`) — `lazyLoadEvent`,
> `onPageChange`, `onMenuItemClick`, `handleActionClick`, `config`, `parentData` (no single correct
> concrete type; the tables are already generic over their row type `<T>`). See the TS-03 exception
> in `angular-standards.md`. Everything else still counts.

---

## Step 3 — Template Checks (`*.component.html`)

For each template in scope:

| Check | Detect | Rule |
|-------|--------|------|
| `*ngFor` without `trackBy` | `*ngFor` missing `trackBy:` | TMPL-01 |
| `@for` without `track` | `@for` missing `track ` | TMPL-01 |
| Method call in binding | `{{ method() }}` or `[prop]="method()"` | TMPL-02 |
| Hardcoded UI text | plain English text not using `\| translate` | TMPL-03 |
| `[disabled]` on form control | `[disabled]=` in reactive form | TMPL-04 |
| `*ngIf` / `*ngFor` used | old structural directives instead of `@if` / `@for` | TMPL-06 |
| `<label>` missing `for` | `<label` without `for` or `[for]` attribute | TMPL-09 |
| Raw `<table>` | `<table` not using `.secondary-table` class | CSS-01 |
| Old accordion API | `p-accordionTab` present — removed in PrimeNG 19 | PRIM-01 |
| Inline element content | block element with text/interpolation on same line as opening or closing tag | HTML-01 |

> **TMPL-06 exception — `*ngTemplateOutlet`:**
> `*ngTemplateOutlet` is NOT a TMPL-06 violation. It has no Angular control-flow equivalent
> and must be preserved exactly as-is. Do NOT flag `*ngTemplateOutlet` in the TMPL-06 check.
>
> **CSS-01 / ARCH-06 exception — shared table wrappers:**
> `common-table.component.html` and `common-edit-table.component.html`
> ARE the shared table wrappers — they legitimately use `<p-table>` directly.
> Do NOT flag these files for ARCH-06.
> A raw `<p-table>` / `<p-treeTable>` in a FEATURE template IS an ARCH-06 violation — flag it and
> point to `<app-common-table>` (use `hasAccordian: true` + `[rowExpansionTemplate]` for master-detail).
> `role-permission-matrix.component.html` is also a permitted exception: an always-editable
> permission checkbox matrix (nested `row.roles[code]` binding, one Save) that no shared component
> can express — do NOT flag it.
>
> **ARCH-06 — ANY raw `<p-table>` / `<table>` in a FEATURE template is a violation** (not just ones
> missing `secondary-table`). Feature templates must never render `<p-table>`/`<table>` directly —
> they use a shared wrapper. Route by whether the table is editable:
> - **Editable grid** → `<app-common-edit-table>` (config mode; see CLAUDE.md §15).
>   Detect editable via any of: `editMode="row"`, `pEditableRow`, `pInitEditableRow`,
>   `pSaveEditableRow`, `p-cellEditor`, or `<table class="line-table">` / `formArrayName` on the table.
> - **Read-only list** → `<app-common-table>` (or `<p-table styleClass="secondary-table">` only inside
>   the shared wrapper). A read-only raw `<p-table>` in a feature is still an ARCH-06 violation —
>   having `secondary-table` does NOT exempt it; the class is necessary but not sufficient.
>
> Report editable hits as: `[HIGH] path:LINE — ARCH-06: raw editable <p-table> in feature; use <app-common-edit-table> (config mode, CLAUDE.md §15)`
> Report read-only hits as: `[HIGH] path:LINE — ARCH-06: raw <p-table> in feature; use <app-common-table>`

---

## Step 4 — Forms Checks

For components containing `FormGroup` / `FormControl`:

| Check | Detect | Rule |
|-------|--------|------|
| Validator in HTML | `required\|minlength\|maxlength\|pattern` attribute in `.html` | FORM-01 |
| No `hasError` helper | component lacks `hasError(` method | FORM-02 |
| No `markAllAsTouched` | submit method lacks `markAllAsTouched` | FORM-03 |
| Form control missing `w-full` | `p-inputtext\|p-select\|p-dropdown\|p-datepicker\|p-inputNumber\|p-password\|p-multiSelect\|p-autoComplete\|p-treeSelect\|p-textarea` without `class=".*w-full` in `.html` | FORM-09 |

**FORM-09 detection:**
Scan every `.html` file for the following form control elements and flag any that do not include `w-full` in their `class` attribute:
- Tags: `p-inputtext`, `p-select`, `p-dropdown`, `p-datepicker`, `p-inputNumber`, `p-password`, `p-multiSelect`, `p-autoComplete`, `p-treeSelect`, `p-textarea`, `input`, `textarea`
- Flag as `[HIGH] FORM-09` if `w-full` is absent from the element's `class` attribute
- Do NOT flag elements that have an explicit fixed width required by the design (e.g., `style="width: 80px"` or `class="w-8rem"`)
- Check shared components too — a violation in `app-wrap-select` affects all usages

---

## Step 5 — Service Checks (`*.service.ts`)

| Check | Detect | Rule |
|-------|--------|------|
| Uses HttpClient | `HttpClient` or `doGet\|doPost` in service | ARCH-05 |
| Returns Observable | `Observable<` as return type for data methods | TS-05 |
| Missing `signal<` | service has no `signal<` — likely not using in-memory state | TS-05 |
| Not `providedIn: 'root'` | missing `providedIn: 'root'` in `@Injectable` | TS-10 |

---

## Step 6 — i18n Checks

| Check | Detect | Rule |
|-------|--------|------|
| Hardcoded text in HTML | English words in template not via `translate` | I18N-01 |
| Hardcoded toast string | `.add({` with an inline `detail:` or `summary:` string literal | I18N-02 |
| Old key prefix | any key starting with `medico-hrms.` in `.html` or `.ts` files | I18N-06 |
| camelCase key segment | key contains uppercase letter after a dot (e.g. `app.label.fullName`) | I18N-06 |
| Key in wrong file | `app.title.*` key found in `label.json`, `error.json`, etc. — or vice versa | I18N-05 |
| Missing hi/ translation | key added to `en/` file but not the matching `hi/` file | I18N-05 |
| Duplicate key value | two different keys in the same or different files resolve to identical English text | I18N-07 |

**Old prefix detection (I18N-06):**
Grep templates and TypeScript for the pattern `'medico-hrms\.` — any match is a violation:
```bash
grep -rn "medico-hrms\." src/app --include="*.html" --include="*.ts"
```
```
[HIGH] src/app/pages/mrf/mrf-list/mrf-list.html:3 — I18N-06: key 'medico-hrms.mrf.list.header.title' uses banned prefix; rename to 'app.title.mrf.list' (only if the heading text is literally "MRF List"; otherwise strip context per I18N-03)
```

**camelCase detection (I18N-06):**
Key segments must be all-lowercase dot-separated words. Flag any key where a segment after a dot starts with an uppercase letter:
```
[HIGH] src/app/pages/admin/admin-panel.html:12 — I18N-06: key 'app.label.employee.fullName' has camelCase segment; rename to 'app.label.employee.full.name'
```

**Module / page-context / sub-type qualifier detection (I18N-03):**
The correct key format is `app.<type>.<field>` where `<field>` is the semantic CONTENT of the string — it names WHAT the text says, not WHERE it is shown. Flag any key that embeds:
- a **module/feature name** not part of the text: `admin` `mrf` `employee` `candidate` `reports` `dashboard` `salary` `leave`
- a **page/screen context** word: `hub` `detail` `list` `directory` `page` `panel` `section` `common`
- a **sub-type qualifier** between type and field: `.tab.` `.text.` `.header.` `.column.` `.toast.` `.tooltip.` `.dialog.` `.status.` `.action.` `.hint.` `.msg.`

Keep a word only if it literally appears in the string's text (e.g. a heading "Employee Hierarchy" → `app.title.employee.hierarchy`).
```
[HIGH] src/assets/i18n/en/label.json — I18N-03: key 'app.label.employee.directory.emp.code' embeds page context 'employee.directory'; rename to 'app.label.emp.code'
[HIGH] src/assets/i18n/en/label.json — I18N-03: key 'app.label.common.actions' — 'common' is noise; rename to 'app.label.actions'
[HIGH] src/assets/i18n/en/label.json — I18N-03: key 'app.label.admin.tab.name' has module name + sub-type qualifier; rename to 'app.label.name'
```

**Key format rules to enforce (`app.<type>.<field>`):**
- ✅ `app.title.reporting.hierarchy`
- ✅ `app.label.full.name` (a "Full Name" field on any screen)
- ✅ `app.error.from.date.required`
- ❌ `medico-hrms.admin.header.reportingHierarchy` (banned prefix + camelCase)
- ❌ `app.label.fullName` (camelCase segment)
- ❌ `app.label.employee.directory.full.name` (module + page context — strip to `app.label.full.name`)
- ❌ `app.label.common.actions` ('common' is noise — strip to `app.label.actions`)
- ❌ `app.label.admin.tab.name` (module name + sub-type qualifier)

**Key-file mismatch detection (I18N-05):**
Read each JSON file and verify all keys start with the expected prefix:
- `en/title.json` → all keys must start with `app.title.`
- `en/label.json` → all keys must start with `app.label.`
- `en/error.json` → all keys must start with `app.error.`
- `en/placeholder.json` → all keys must start with `app.placeholder.`
- `en/button.json` → all keys must start with `app.button.`

```
[HIGH] src/assets/i18n/en/label.json:45 — I18N-05: key 'app.title.leave.management' found in label.json; move to title.json
```

**Duplicate value detection (I18N-07):**
Collect all English values from all `en/*.json` files. Flag any two keys that share the exact same value:
```
[MEDIUM] I18N-07: keys 'app.label.common.save' and 'app.button.form.save' both resolve to "Save" — consolidate to one canonical key
```

---

## Step 7 — Naming Conventions

| Check | Detect | Rule |
|-------|--------|------|
| Component class suffix | `@Component` class not ending in `Component` | CONV-01 |
| Service class suffix | `@Injectable` class not ending in `Service` | CONV-02 |
| Interface not in `core/interface/` | interface defined inline in component | ARCH-03 |

---

## Step 8 — Shared Component Reuse (ARCH-06)

Scan each template for hand-rolled UI that should use MEDICO shared patterns:

| Raw usage | Should use | Rule |
|-----------|------------|------|
| Raw `<p-table>` / `<table>` in a **feature** template, **editable** (`editMode="row"`, `pEditableRow`, `p-cellEditor`, `formArrayName`, or `class="line-table"`) | `<app-common-edit-table>` (config mode, CLAUDE.md §15) | ARCH-06 |
| Raw `<p-table>` / `<table>` in a **feature** template, **read-only** (incl. ones that already have `secondary-table`) | `<app-common-table>` | ARCH-06 |
| `<p-dialog` for confirmation | `AppDialogService.open(ConfirmDialogComponent, ...)` | ARCH-06 |
| `<p-select` directly in form (not app-wrap-select) | `app-wrap-select` | ARCH-06 |
| `<p-multiSelect` directly in form | `app-wrap-multi-select` | ARCH-06 |
| `<p-datePicker` directly in form | `app-wrap-datepicker` | ARCH-06 |
| Custom breadcrumb markup | `app-breadcrumbs` | ARCH-06 |
| Hand-rolled **filter bar** — a `request-header accent` "Filters" bar and/or a `grid formgrid` field card with Reset/Search buttons, in a feature template | `<app-common-filters [fields] [(value)] (search) (reset)>` (config mode; accordion — see CLAUDE.md §4.6) | ARCH-06 |
| Hand-rolled **export buttons** — raw `.icon-btn` `<button>`s (Excel/PDF/CSV) in a feature template | `<app-common-export [buttons] (action)>` (config mode — see CLAUDE.md §4.5) | ARCH-06 |
| Hand-rolled **summary / KPI cards** — a `grid` of `.common-card` / `.icon` tiles in a feature template | `<app-common-stats [stats]="stats()">` (config mode; `StatCard[]` — see CLAUDE.md §4.1) | ARCH-06 |

Report each hit as: `[HIGH] path:LINE — ARCH-06: raw <x> used; should use <y>`

**ARCH-06 — hand-rolled stat cards detection:**
Any feature template (`src/app/pages/**`) containing `class="common-card"` (typically a `<div class="grid ...">` wrapping one or more `.common-card` tiles) is a violation — the summary/KPI row must be the shared `<app-common-stats>` component. Only scan `src/app/pages/**`; `.common-card` / `.icon` legitimately live inside `core/shared/**` (e.g. `common-stats.component.html`, `common-tab-view.component.html`) — do NOT flag any file under `core/shared/`.
```
[HIGH] src/app/pages/batch/batch-list/batch-list.component.html:9 — ARCH-06: hand-rolled .common-card grid in feature; use <app-common-stats [stats]="stats()"> (config mode, CLAUDE.md §4.1)
```

### Step 8b — List-page layout (CSS-05)

**List pages** (feature templates containing `<app-common-table>` at the top level, i.e. not only inside an `<ng-template>`) must use the rounded-card layout — export bar + table inside ONE wrapper, no section header:

```html
<div [ngClass]="!isMobile ? 'border-round-xl shadow-3 bg-white p-2' : 'p-0 mt-2'">
  <app-common-export [buttons]="buttons" (action)="onExport($event)" [title]="…" [count]="…" />
  <app-common-table … />
</div>
```

Flag on a list page:
1. Any `.request-header` — the section header was removed from the list standard; its title lives in the export bar's `[title]`/`[count]`, its action `<p-button>`s become `ExportAction` ids in `[buttons]` routed by `onExport(action)` (see CLAUDE.md §4.5).
2. `<div class="card">` wrapping `<app-common-table>` — replace with the `[ngClass]` rounded wrapper above (TS needs `NgClass` + a `LayoutService`-backed `get isMobile()`).
3. An `<app-common-export>` that is NOT inside the rounded wrapper.

```
[HIGH] src/app/pages/staff/staff-list/staff-list.component.html:17 — CSS-05: .request-header on a list page; fold title/actions into <app-common-export> and use the rounded-card wrapper (CLAUDE.md §4.5)
[HIGH] src/app/pages/staff/staff-list/staff-list.component.html:42 — CSS-05: <div class="card"> around app-common-table; use the [ngClass] border-round-xl wrapper
```

**Form / detail pages** still use `.request-header accent` — there, scan for `.request-header` that is the first child of a `.card` div (the header must sit OUTSIDE and before the card):

```
[HIGH] src/app/pages/reports/reports-mis.html:42 — CSS-05: .request-header is inside .card; move it before the card div (header must be a sibling, not a child)
```

---

## Step 9 — Breadcrumb / Navigation Checks (NAV)

**Scope:** Every component loaded by a route (`loadComponent` in `*.routes.ts`). Excludes dialogs, tab sub-components, and shared utilities.

### Step 9a — Route metadata (NAV-02)
Scan every `*.routes.ts` file. Flag any route that is missing `data: { breadcrumb: '...' }`:
```
[HIGH] src/app/pages/pages.routes.ts:12 — NAV-02: route path "employees/:id" has no data.breadcrumb metadata
```

### Step 9b — Page template breadcrumb (NAV-01)
For each component identified in Step 9a, read its template (`.html`).
Flag templates that do NOT contain `<app-breadcrumbs` as the first interactive element:
```
[HIGH] src/app/pages/mrf/mrf-list/mrf-list.html — NAV-01: <app-breadcrumbs> missing; every routed page must start with the shared breadcrumb component
```

### Step 9c — Back button on child routes (NAV-03)
Child/detail routes are those whose `path` contains `:` (dynamic segment) OR whose page is clearly a detail/edit/create view.
For each child page: verify the template has `[backButton]="true"` on `<app-breadcrumbs>` AND the component class has an `(actionClick)` handler that calls `location.back()`.
Flag missing either:
```
[HIGH] src/app/pages/mrf/mrf-detail/mrf-detail.html — NAV-03: detail route must have [backButton]="true" on <app-breadcrumbs>
[HIGH] src/app/pages/mrf/mrf-detail/mrf-detail.ts — NAV-03: no (actionClick) handler found; must call location.back() on GO_BACK action
```

### Step 9d — Translated breadcrumb text (NAV-04)
Flag any `<app-breadcrumbs>` that binds a hardcoded English string to `[title]` or `[subtitle]`:
```
[MEDIUM] src/app/pages/dashboard/dashboard.html:1 — NAV-04: [title]="'Dashboard'" is a hardcoded string; use | translate
```

### Step 9e — Hand-rolled breadcrumbs (NAV-05)
Flag any template that implements custom breadcrumb-like markup instead of `<app-breadcrumbs>`:
- `<p-breadcrumb` — PrimeNG breadcrumb used directly
- Any `<nav` or `<ol` or `<ul` containing "breadcrumb" in its class name
```
[HIGH] src/app/pages/employee/employee-hub.html:5 — NAV-05: hand-rolled breadcrumb markup; replace with <app-breadcrumbs>
```

### Step 9f — Flat sibling list+detail routes (NAV-06)
Scan every `*.routes.ts` file. For each pair of routes where one is `path: 'foo'` (with `loadComponent`) and a sibling is `path: 'foo/:id'` at the **same array level**, flag as NAV-06.

Detection: look for routes at the same nesting depth where route A's `path` is a prefix of route B's `path` and route B adds a dynamic segment (`/:id`, `/:slug`, etc.).

```
[HIGH] src/app/pages/pages.routes.ts — NAV-06: routes "employees" and "employees/:id" are flat siblings; restructure as component-less parent with children so the topbar breadcrumb shows the full trail (Employee Directory / Employee Hub)
```

**Correct pattern — component-less parent:**
```typescript
{
  path: 'employees',
  data: { breadcrumb: 'Employee Directory' },
  children: [
    { path: '', loadComponent: () => import('...EmployeeDirectoryComponent') },
    { path: ':id', data: { breadcrumb: 'Employee Hub' }, loadComponent: () => import('...EmployeeHubComponent') },
  ],
}
```

### Step 9g — Per-page breadcrumb responsive wrapping (NAV-07, INFO)
`<app-breadcrumbs>` is **mobile-only by design** (its `.balance-header` is hidden at ≥ 992px; the desktop topbar shows the breadcrumb trail). Flag any page that wraps `<app-breadcrumbs>` in its own responsive markup (a `@media`/`md:hidden`/`*ngIf="isMobile"` wrapper) or duplicates the page title on desktop — the shared component already owns this.

```
[INFO] src/app/pages/mrf/mrf-list/mrf-list.html:3 — NAV-07: <app-breadcrumbs> wrapped in a per-page mobile-only guard; remove it, the shared component is already mobile-only
```

---

## Step 11 — Formatting (FORMAT-01)

**Formatting is IDE-driven — there is nothing to run here.** Every file is formatted on save by VSCode's built-in **Language Features** formatters (configured per-language in `.vscode/settings.json`): HTML → `vscode.html-language-features`, SCSS/CSS → `vscode.css-language-features`, JSON/JSONC → `vscode.json-language-features`, TS/JS → `vscode.typescript-language-features`. **Prettier is not used** and there is **no `prettier --check`** step.

Because the built-in formatters have no CLI, FORMAT-01 is **not audited by this command** — do not emit FORMAT-01 findings. The only formatting-related rule that IS audited is **HTML-01** (multi-line elements) in Step 12 below.

> **Note:** There is no PostToolUse Prettier hook — it has been removed. Do not re-introduce a Prettier check/format step. HTML layout (open tag / content / close tag on separate lines) is preserved by `html.format.preserveNewLines: true` and audited via HTML-01.

---

## Step 12 — HTML Element Formatting (HTML-01)

Scan every `.html` file for block elements that have text, interpolation (`{{ }}`), or pipes on the **same line** as the opening or closing tag.

Run:
```bash
grep -rn "<\(label\|span\|div\|p\|button\|a\|td\|th\|li\|option\|h[1-6]\|p-button\|p-message\|p-card\|p-dialog\)[^>]*>.\+</" <scope> --include="*.html"
```

Flag each match as **[MEDIUM] HTML-01**:

```
[MEDIUM] src/app/pages/mrf/mrf-list/mrf-list.html:76 — HTML-01: <label> has inline content; place opening tag, content, and closing tag on separate lines
```

**Correct pattern:**
```html
<label for="entity">
  {{ 'medico-hrms.mrf.list.placeholder.entity' | translate }}
</label>
```

**Violation pattern (flagged):**
```html
<label for="entity">{{ 'medico-hrms.mrf.list.placeholder.entity' | translate }}</label>
```

> **Exceptions — do NOT flag:**
> - Self-closing elements: `<input />`, `<img />`, `<br />`, `<hr />`
> - Elements with only a single short static word (e.g. `<th>Name</th>` in a table header is acceptable if the team explicitly allows it)
> - Angular control-flow lines: `@if (...)`, `@for (...)`, `@switch (...)`

---

## Output Format

```
[SEVERITY] path/file.ts:LINE — RULE-ID: one-line description
```

Then a summary table:

```
## MEDICO HRMS — Audit Summary
| Category         | CRITICAL | HIGH | MEDIUM | LOW |
|------------------|----------|------|--------|-----|
| Architecture     |          |      |        |     |
| TypeScript       |          |      |        |     |
| Templates        |          |      |        |     |
| Forms            |          |      |        |     |
| Services         |          |      |        |     |
| i18n             |          |      |        |     |
| Naming           |          |      |        |     |
| Formatting (TS)  |          |      |        |     |
| HTML Formatting  |          |      |        |     |
| **TOTAL**        |          |      |        |     |

Files analyzed: N | Files with violations: N | Clean files: N
```

Then list the **Top 10 highest-impact fixes** (CRITICAL first, then by volume).
