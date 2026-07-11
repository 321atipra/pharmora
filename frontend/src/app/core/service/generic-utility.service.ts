import { Injectable } from '@angular/core';
import { AbstractControl, FormGroup } from '@angular/forms';
import { ERROR_KEY_MAP } from '@/core/constrains/error-key-map';

@Injectable({ providedIn: 'root' })
export class GenericUtilityService {
  errorKeyMap = ERROR_KEY_MAP;

  constructor() {}

  parseTypedDate(event: Event, control: AbstractControl | null | undefined) {
    let input = (event.target as HTMLInputElement)?.value?.trim();

    // ✅ 1. EMPTY → let required validator handle
    if (!input) {
      control?.setValue(null);
      control?.markAsTouched();
      return;
    }

    const mmmRegex = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/;
    const numericRegex = /^(\d{1,2})-(\d{1,2})-(\d{4})$/;

    let day: number;
    let monthIndex: number;
    let year: number;

    const monthMap: Record<string, any> = {
      Jan: 0,
      Feb: 1,
      Mar: 2,
      Apr: 3,
      May: 4,
      Jun: 5,
      Jul: 6,
      Aug: 7,
      Sep: 8,
      Oct: 9,
      Nov: 10,
      Dec: 11,
    };

    let match = input.match(mmmRegex);

    // ✅ dd-MMM-yyyy
    if (match) {
      day = Number.parseInt(match[1], 10);

      const monthStr =
        match[2].charAt(0).toUpperCase() + match[2].slice(1).toLowerCase();
      monthIndex = monthMap[monthStr];
      year = Number.parseInt(match[3], 10);

      if (monthIndex === undefined) {
        control?.setErrors({ invalidDate: true });
        return;
      }
    }

    // ✅ dd-MM-yyyy
    else {
      match = input.match(numericRegex);

      if (!match) {
        control?.setErrors({ invalidDate: true });
        return;
      }

      day = Number.parseInt(match[1], 10);
      const monthNum = Number.parseInt(match[2], 10);
      year = Number.parseInt(match[3], 10);

      if (monthNum < 1 || monthNum > 12) {
        control?.setErrors({ invalidDate: true });
        return;
      }

      monthIndex = monthNum - 1;
    }

    const date = new Date(year, monthIndex, day);

    // ✅ Final validation
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== monthIndex ||
      date.getDate() !== day
    ) {
      control?.setErrors({ invalidDate: true });
      return;
    }

    // ✅ VALID → clear errors + set value
    control?.setErrors(null);
    control?.setValue(date);
  }

  hasError(form: FormGroup, key: string, error: string = 'required'): boolean {
    const control = form.get(key);
    return !!(
      control &&
      control.hasError(error) &&
      (control.dirty || control.touched)
    );
  }

  public getErrorMessageKey(form: FormGroup, key: string): string | null {
    const control = form.get(key);

    if (!control || !(control.dirty || control.touched)) return null;

    const errors = control.errors;
    if (!errors) return null;

    const fieldErrors = this.errorKeyMap[key];

    for (const errorKey of Object.keys(errors)) {
      if (fieldErrors?.[errorKey]) {
        return fieldErrors[errorKey];
      }
    }

    return null;
  }

  getErrorKey(form: FormGroup, key: string): string | null {
    const control = form.get(key);

    if (!control || !(control.dirty || control.touched)) return null;

    if (control.hasError('required')) {
      return 'required';
    }

    if (control.hasError('invalidDate')) {
      return 'invalidDate';
    }

    if (control.hasError('minlength')) {
      return 'minlength';
    }

    return null;
  }
}
