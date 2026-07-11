/**
 * Generic dropdown / select option used across filter bars and reactive forms.
 * `T` is the shape of the bound value — defaults to `string`; pass `number`,
 * `boolean`, or a union (e.g. `SelectOption<string | number | null>`) as needed.
 */
export interface SelectOption<T = string> {
  label: string;
  value: T;
}
