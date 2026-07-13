import { SelectOption } from './select-option.interface';

/** Field types the shared `app-common-filters` bar can render. */
export type FilterFieldType = 'text' | 'select' | 'date';

/**
 * One filter control in a `app-common-filters` bar. The `key` is the property
 * the field reads/writes on the bound `value` object (the page's filter model).
 */
export interface FilterField {
  /** Property name on the bound filter model (e.g. `searchName`, `status`). */
  key: string;
  /** i18n key for the field label (e.g. `app.label.category.name`). */
  label: string;
  type: FilterFieldType;
  /**
   * i18n key for the placeholder — **required** on every field. For `select`
   * fields this is the empty-state text, e.g. `app.placeholder.status` →
   * "Select Status".
   */
  placeholder: string;
  /** Options for `type: 'select'`. */
  options?: SelectOption<unknown>[];
  /** Enable the search box inside a `select`. */
  filter?: boolean;
  /** PrimeFlex column class — defaults to `col-12 md:col-4`. */
  colClass?: string;
}

/** Optional config wrapper (kept simple; pages usually pass `[fields]` directly). */
export interface CommonFilterConfig {
  fields: FilterField[];
}
