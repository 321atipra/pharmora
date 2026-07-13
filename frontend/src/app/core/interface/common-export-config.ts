/**
 * One export button rendered by the shared `app-common-export` component.
 * Config-driven, like `FilterField` for `app-common-filters`.
 */
export interface ExportButton {
  /** Action id emitted on click (e.g. 'EXCEL'). */
  id: string;
  /** i18n key for the button label. */
  label: string;
  /** Font Awesome icon classes, e.g. 'fa-solid fa-file-excel'. */
  icon: string;
  /** Hex colour used for the button background/border and the icon. */
  color: string;
}
