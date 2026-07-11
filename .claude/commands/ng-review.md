# ng-review — MEDICO HRMS Pre-PR Review

You are a senior Angular architect doing a pre-PR standards review of MEDICO HRMS.

Load rules: `.claude/standards/angular-standards.md`

## Scope
$ARGUMENTS — if empty, review all staged/changed files via `git diff --name-only HEAD`

Accepted forms:
- `/ng-review` — review all staged/changed files
- `/ng-review src/app/pages/leave-management/` — review a feature folder
- `/ng-review src/app/pages/leave-management/leave-list.component.ts` — review one file

For each failure: show exact `file:line` and a one-line fix instruction.

---

## Pre-PR Checklist

### File Size
- [ ] No `.ts` file exceeds 1000 lines `(ARCH-01)`
- [ ] No `.html` file exceeds 1000 lines `(ARCH-01)`

### Component Structure
- [ ] All components have `standalone: true` `(TS-01)`
- [ ] All components use `ChangeDetectionStrategy.OnPush` `(TS-01)`
- [ ] All dependencies injected via `inject()` — no constructor injection `(TS-09)`
- [ ] No `CommonModule` imported — specific imports only `(CSS-04)`

### Subscriptions & Lifecycle
- [ ] All `.subscribe()` calls use `takeUntil(this.destroy$)` `(TS-02)`
- [ ] `ngOnDestroy` implemented on every component with subscriptions `(TS-02)`

### Type Safety & Code Quality
- [ ] No `: any` types `(TS-03)`
- [ ] No `console.log / warn / error` statements `(TS-04)`
- [ ] All interfaces in `core/interface/` — not inline `(ARCH-03)`
- [ ] No method exceeds ~40 lines `(TS-07)`
- [ ] No hardcoded status/type string literals `(TS-08)`

### Services — Prototype Pattern
- [ ] No `HttpClient` anywhere `(ARCH-05)`
- [ ] Services use `signal<T[]>([])` for state — no `Observable` data streams `(TS-05)`
- [ ] No nested subscriptions — RxJS composition used `(TS-06)`

### Templates
- [ ] `@for` used (not `*ngFor`); `track` present on every loop `(TMPL-01 / TMPL-06)`
- [ ] `@if` used (not `*ngIf`) `(TMPL-06)`
- [ ] No `p-accordionTab` — uses new PrimeNG 19 accordion API `(PRIM-01)`
- [ ] No method calls in template bindings `(TMPL-02)`
- [ ] No hardcoded UI text — all via `| translate` `(TMPL-03)`
- [ ] No `[disabled]` on reactive form controls `(TMPL-04)`
- [ ] Every `<label>` has a `for` or `[for]` attribute `(TMPL-09)`
- [ ] All block elements use multi-line format — opening tag / content / closing tag on separate lines `(HTML-01)`

### Forms
- [ ] Validators in TypeScript only — no `required`/`minlength` in HTML `(FORM-01)`
- [ ] `hasError()` helper used for validation display `(FORM-02)`
- [ ] `form.markAllAsTouched()` in submit handler `(FORM-03)`
- [ ] All form controls have `class="w-full"` — appended to existing class, never replaced `(FORM-09)`
- [ ] Required labels use `.required-field` class `(FORM-10)`

### Breadcrumbs (routed pages only)
- [ ] Every routed page template starts with `<app-breadcrumbs [title]="..." />` `(NAV-01)`
- [ ] `BreadcrumbsComponent` added to component imports where used `(NAV-01)`
- [ ] Every route in changed `*.routes.ts` files has `data: { breadcrumb: '...' }` `(NAV-02)`
- [ ] Child/detail pages use `[backButton]="true"` + `(actionClick)` handler calling `location.back()` `(NAV-03)`
- [ ] Breadcrumb `[title]` / `[subtitle]` use `| translate` — no hardcoded text `(NAV-04)`
- [ ] No hand-rolled breadcrumb markup — only `<app-breadcrumbs>` `(NAV-05)`

### i18n
- [ ] All new keys follow `app.<type>.<field>` format — the key names the CONTENT, not the screen. All lowercase, dot-separated, **no module/feature name**, **no page/screen context** (hub/detail/list/directory/page/panel/section/common), **no sub-type qualifiers** (tab/text/header/column/toast/tooltip/dialog/status between type and field) `(I18N-03)`
- [ ] No `medico-hrms.` prefix used anywhere in templates or TypeScript `(I18N-06)`
- [ ] No camelCase segments in any translation key `(I18N-06)`
- [ ] Each key lives in the correct type file: titles → `title.json`, labels → `label.json`, errors → `error.json`, placeholders → `placeholder.json`, buttons → `button.json` `(I18N-05)`
- [ ] New keys added to both `en/` and `hi/` files `(I18N-05)`
- [ ] No duplicate values — existing key reused if same English text already exists `(I18N-07)`
- [ ] No hardcoded English strings in HTML or TS — all via `| translate` `(I18N-01)`

### Formatting
Run Prettier check on changed `.ts`/`.scss`/`.json` files. **HTML is excluded from Prettier** — checked separately via HTML-01.

```bash
npx prettier --check "<changed-ts-scss-json-glob>"
```
- [ ] All `.ts` files pass `prettier --check` `(FORMAT-01)`
- [ ] All `.scss` files pass `prettier --check` `(FORMAT-01)`
- [ ] All `.json` files pass `prettier --check` `(FORMAT-01)`
- [ ] All changed `.html` files — block elements use multi-line format (run HTML-01 grep) `(HTML-01)`

If FORMAT-01 fails: run `npx prettier --write "<file>"` to auto-fix, then re-check.
If HTML-01 fails: manually reformat the flagged element — show diff, confirm with user.

### Architecture & CSS
- [ ] MEDICO shared components used — no hand-rolled table / **filter bar** / select / datepicker / dialog `(ARCH-06)`
- [ ] List filter section uses `<app-common-filters>` (config-driven), export buttons projected into it `(ARCH-06, CLAUDE.md §4.6)`
- [ ] Constants/enums in `core/constrains/` — not inline `(ARCH-07)`
- [ ] Component SCSS uses `var(--app-*)` — no raw hex `(CSS-02)`
- [ ] No PrimeNG global style overrides in component SCSS `(CSS-03)`

---

## Output

```
## MEDICO HRMS — Pre-PR Review
```

List all failures:
```
❌ RULE-ID  path/file.ts:LINE — what's wrong
   Fix: one-line instruction
```

Summary:
```
Checked: N files | N checklist items | Passed: N | Failed: N (CRITICAL: N, HIGH: N)
```

Final verdict — one of:
- `✅ READY TO MERGE — all blocking checks pass`
- `❌ NEEDS FIXES — N blocking issues must be resolved before merge`
