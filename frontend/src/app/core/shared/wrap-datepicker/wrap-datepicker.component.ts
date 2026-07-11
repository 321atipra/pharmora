import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { ControlValueAccessor, FormsModule, NgControl } from '@angular/forms';
import { GenericUtilityService } from '@/core/service/generic-utility.service';
import { DatePickerModule } from 'primeng/datepicker';

@Component({
  selector: 'app-wrap-datepicker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePickerModule, FormsModule],
  templateUrl: './wrap-datepicker.component.html',
})
export class WrapDatepickerComponent implements ControlValueAccessor {
  @Input() placeholder: string = '';
  @Input() maxDate: Date | undefined | null;
  @Input() minDate: Date | undefined | null;
  @Input() yearRange: string = `1950:${new Date().getFullYear()}`;
  @Input() dateFormat: string = 'dd-M-yy';
  @Input() inputId: string = '';
  @Input() styleClass: string = 'w-full';
  @Input() showIcon: boolean = true;
  @Input() readonlyInput: boolean = false;
  @Input() monthNavigator: boolean = true;
  @Input() yearNavigator: boolean = true;
  @Input() timeonly: boolean = false;
  @Input() hourFormat: '12' | '24' = '12';
  @Input() showTime: boolean = false;
  @Output() dateChange = new EventEmitter<any>();
  value: Date | null = null;
  isDisabled: boolean = false;

  private readonly genericUtilityService = inject(GenericUtilityService);
  private readonly ngControl = inject(NgControl, {
    optional: true,
    self: true,
  });
  private readonly cdr = inject(ChangeDetectorRef);
  private _onChange = (_: any) => {};
  private onTouched = () => {};

  constructor() {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }
  }

  writeValue(val: any): void {
    this.value = val ? new Date(val) : null;
    this.cdr.markForCheck();
  }

  registerOnChange(fn: any): void {
    this._onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled = isDisabled;
    this.cdr.markForCheck();
  }

  onModelChange(val: any): void {
    this.value = val;
    this._onChange(val);
    this.onTouched();
    this.dateChange.emit(val);
  }

  onDateTyped(event: any): void {
    const input = event.target?.value?.trim();
    // Skip empty blur events — happens when calendar overlay closes before input is populated
    // (race condition). PrimeNG handles clearing via ngModelChange(null) on its own.
    if (!input) {
      return;
    }
    const control = this.ngControl?.control;
    this.genericUtilityService.parseTypedDate(event, control);
    if (control?.value) {
      this.value = control.value;
      this._onChange(this.value);
      this.onTouched();
      this.dateChange.emit(this.value);
    }
  }
}
