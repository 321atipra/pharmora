# ng-validate — MEDICO HRMS Deep File Validator

You are a senior Angular code reviewer performing deep standards validation on specific file(s).

Load rules: `.claude/standards/angular-standards.md`

## Target
$ARGUMENTS — one or more files or a folder path.

Read all files at the target path fully, then run the complete checklist per file type.

Accepted forms:
- `/ng-validate src/app/pages/leave-management/leave-list.component.ts`
- `/ng-validate src/app/pages/leave-management/`
- `/ng-validate src/app/core/service/leave-management.service.ts`

---

## Component Checklist (`*.component.ts`)

**Architecture**
- [ ] `ARCH-01` File ≤ 1000 lines
- [ ] `ARCH-03` Interfaces imported from `core/interface/` — not defined inline
- [ ] `ARCH-05` No `HttpClient` injected

**Decorator**
- [ ] `TS-01a` `standalone: true`
- [ ] `TS-01b` `changeDetection: ChangeDetectionStrategy.OnPush`

**Dependency Injection**
- [ ] `TS-09` Uses `inject()` function — no constructor parameter injection

**Subscriptions & Lifecycle**
- [ ] `TS-02a` Every `.subscribe()` pipes `takeUntil(this.destroy$)`
- [ ] `TS-02b` `private readonly destroy$ = new Subject<void>()` declared
- [ ] `TS-02c` `ngOnDestroy` with `destroy$.next(); destroy$.complete()`

**Type Safety**
- [ ] `TS-03` No `: any` — typed interfaces for all inputs, outputs, form values, service returns
- [ ] `TS-06` No nested subscriptions — uses `switchMap` / `forkJoin` / `combineLatest`

**Code Quality**
- [ ] `TS-04` No `console.log / warn / error`
- [ ] `TS-07` No method exceeds ~40 lines
- [ ] `TS-08` No hardcoded status/type/role string literals — uses `core/constrains/` enums

**Imports**
- [ ] `CSS-04` No `CommonModule` in imports — uses specific (`NgClass`, `DatePipe`, etc.)

**Naming**
- [ ] `CONV-01` Class ends in `Component`; file name is kebab-case

---

## Template Checklist (`*.component.html`)

- [ ] `ARCH-01` Template ≤ 1000 lines
- [ ] `ARCH-06` No hand-rolled UI that duplicates MEDICO shared patterns — see table in `angular-standards.md`
- [ ] `ARCH-06` Filter section uses `<app-common-filters [fields] [(value)] (search) (reset)>` — not a hand-rolled `request-header accent` "Filters" + `grid formgrid` card; export buttons are a **separate** `<app-common-export>`, not projected into the filter (CLAUDE.md §4.6)
- [ ] `CSS-05` List page uses the rounded-card layout: `<div [ngClass]="!isMobile ? 'border-round-xl shadow-3 bg-white p-2' : 'p-0 mt-2'">` wrapping `<app-common-export>` + `<app-common-table>`; NO `.request-header` and NO `<div class="card">` on list pages — page actions are `ExportAction` ids in `[buttons]` routed via `onExport(action)` (CLAUDE.md §4.5)
- [ ] `ARCH-06` Data tables in feature templates use `<app-common-table>` / `<app-common-edit-table>` (config-driven) — raw `<p-table>` only inside the shared table wrappers
- [ ] `TMPL-01` Every `@for` has `track`, every `*ngFor` has `trackBy:`
- [ ] `TMPL-02` No method calls in template bindings (`{{ fn() }}` or `[prop]="fn()"`)
- [ ] `TMPL-03` No hardcoded UI text — all via `| translate`
- [ ] `TMPL-04` No `[disabled]` on reactive form controls
- [ ] `TMPL-06` Uses `@if` / `@for` / `@switch` — not `*ngIf` / `*ngFor` / `*ngSwitch`
- [ ] `TMPL-07` No nesting deeper than ~4 levels without a child component
- [ ] `TMPL-09` Every `<label>` has a `for` or `[for]` attribute matching its control's `id`
- [ ] `PRIM-01` No `p-accordionTab` — uses `p-accordion-panel` / `p-accordion-header` / `p-accordion-content` with `AccordionModule` import
- [ ] `HTML-01` All block elements use multi-line format — opening tag, content, closing tag each on their own line; no inline text/interpolation on the same line as a tag

---

## Forms Checklist (components with `FormGroup`)

- [ ] `FORM-01` No HTML validation attributes (`required`, `minlength`, etc.) in template
- [ ] `FORM-02` `hasError(field, errorKey)` helper defined and used for validation display
- [ ] `FORM-03` `this.form.markAllAsTouched()` called before validity check in submit
- [ ] `FORM-04` Reset calls `form.reset()` + `markAsPristine()` + `markAsUntouched()`
- [ ] `FORM-05` Edit pre-fill uses `patchValue` (not `setValue` unless setting all fields)
- [ ] `FORM-06` No `[disabled]="condition"` — controlled via `control.disable() / enable()`
- [ ] `FORM-07` Cross-field validators at `FormGroup` level, not per-control
- [ ] `FORM-09` Every form control (`p-inputtext`, `p-select`, `p-dropdown`, `p-datepicker`, `p-inputNumber`, `p-password`, `p-multiSelect`, `p-autoComplete`, `p-treeSelect`, `p-textarea`, `input`, `textarea`) has `class="w-full"` (or `w-full` appended to existing class) — omit only when design specifies fixed width
- [ ] `FORM-10` Required labels use `.required-field` CSS class — no hardcoded `*`

---

## Breadcrumb Checklist (routed page components)

*Only applies to components loaded via `loadComponent` in a `*.routes.ts` file.*

- [ ] `NAV-01` Template starts with `<app-breadcrumbs [title]="..." />`
- [ ] `NAV-01` `BreadcrumbsComponent` is in the component's `imports` array
- [ ] `NAV-02` The component's route in `*.routes.ts` has `data: { breadcrumb: '...' }` metadata
- [ ] `NAV-03` (Child/detail pages only) `<app-breadcrumbs>` has `[backButton]="true"` and `(actionClick)="onBreadcrumbAction($event)"`
- [ ] `NAV-03` (Child/detail pages only) Component class has `onBreadcrumbAction` method that calls `this.location.back()` on `ActionConstant.GO_BACK`
- [ ] `NAV-04` Breadcrumb `[title]` and `[subtitle]` bindings use `| translate` — no hardcoded English strings
- [ ] `NAV-05` No hand-rolled breadcrumb markup (`<p-breadcrumb>`, custom nav trail, etc.)

**Child page definition:** Any page reached by clicking a row/card in a list view, or any route with a dynamic segment (`:id`, `:slug`, etc.).

---

## Service Checklist (`*.service.ts`)

- [ ] `CONV-02` Class ends in `Service`
- [ ] `TS-05` State stored in `signal<T[]>([])` — no `Observable` data streams, no HttpClient
- [ ] `ARCH-05` No `HttpClient` / `doGet` / `doPost` anywhere in service
- [ ] `TS-09` Uses `inject()` if any dependencies needed
- [ ] `TS-10` `@Injectable({ providedIn: 'root' })` present
- [ ] `TS-04` No `console.log / warn / error`
- [ ] `TS-03` No `: any` return types — all methods typed

---

## Interface Checklist (`*.interface.ts`)

- [ ] `ARCH-03` File is in `src/app/core/interface/`
- [ ] No class logic — interfaces only (no methods with implementations)
- [ ] `Create{Feature}Request` type exported alongside main interface

---

## i18n Checklist

- [ ] `I18N-01` No hardcoded UI strings — all via `| translate` or `translateService.instant()`
- [ ] `I18N-03` Keys follow `app.<type>.<field>` — names the CONTENT not the screen. All lowercase, dot-separated, **no module/feature name**, **no page/screen context** (hub/detail/list/directory/page/panel/section/common), **no sub-type qualifiers** (tab/text/header/column/toast/dialog/status) (✅ `app.label.full.name` ❌ `app.label.employee.directory.full.name` — module + page context must be removed)
- [ ] `I18N-06` No `medico-hrms.` prefix anywhere — grep `src/app` for `'medico-hrms\.` to confirm zero matches
- [ ] `I18N-06` No camelCase segments — every key segment after a dot is lowercase only
- [ ] `I18N-05` Each key is in the correct type file: `app.title.*` → `title.json`, `app.label.*` → `label.json`, `app.error.*` → `error.json`, `app.placeholder.*` → `placeholder.json`, `app.button.*` → `button.json`
- [ ] `I18N-05` Every new key exists in both `src/assets/i18n/en/` and `src/assets/i18n/hi/`
- [ ] `I18N-07` No duplicate values — no two keys share the same English translation text
- [ ] All translation lookups resolve at runtime — no missing-key warnings in browser console

---

## CSS / SCSS Checklist

- [ ] `CSS-02` Component SCSS uses `var(--app-*)` — no raw hex colors
- [ ] `CSS-03` No overrides for global PrimeNG styles (`.p-inputtext`, `.p-button`, etc.)
- [ ] `CSS-05` Minimal SCSS — utility classes used where possible

---

## Formatting Checklist

### FORMAT-01 — IDE-driven (nothing to run)

**Formatting is IDE-driven — there is nothing to run here.** Every file is formatted on save by VSCode's built-in **Language Features** formatters (configured per-language in `.vscode/settings.json`): HTML → `vscode.html-language-features`, SCSS/CSS → `vscode.css-language-features`, JSON/JSONC → `vscode.json-language-features`, TS/JS → `vscode.typescript-language-features`. **Prettier is not used** and there is **no `prettier --check`** step — FORMAT-01 is not validated. HTML element structure is validated via HTML-01 above.

> **Note:** The PostToolUse hook auto-formats `.ts`/`.scss`/`.json` on every Claude edit.

### HTML-01 — Multi-line element check

Scan the HTML file for block elements with inline content:

```bash
grep -n "<\(label\|span\|div\|p\|button\|a\|td\|th\|li\|option\|h[1-6]\|p-button\|p-message\|p-card\|p-dialog\)[^>]*>.\+</" <file>.html
```

- [ ] `HTML-01` No block element has text/interpolation on the same line as its opening or closing tag

---

## Output Format

For each check:
```
✅ RULE-ID  — brief confirmation
❌ RULE-ID  path/file.ts:LINE — what's wrong | Fix: one-line instruction
```

End with:
```
Score: N/M checks passed (N%)
Blocking issues (CRITICAL/HIGH): N

Verdict: ✅ COMPLIANT — ready for PR
      or ❌ NOT READY — fix N blocking issues first
```
