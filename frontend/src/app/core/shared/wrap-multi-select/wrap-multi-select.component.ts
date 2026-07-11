import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  inject,
  Input,
  Output,
  ViewChild,
} from '@angular/core';
import { FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MultiSelectModule } from 'primeng/multiselect';
@Component({
  selector: 'app-wrap-multi-select',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MultiSelectModule, FormsModule],
  templateUrl: './wrap-multi-select.component.html',
  styleUrl: './wrap-multi-select.component.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => WrapMultiSelectComponent),
      multi: true,
    },
  ],
})
export class WrapMultiSelectComponent {
  @Input() options: any[] = [];
  @Input() optionLabel: string = 'label';
  @Input() optionValue: string = 'value';
  @Input() placeholder: string = '';
  @Input() filterPlaceholder: string = '';
  @Input() styleClass: string = '';
  @Input() id: string = '';
  @Input() disabled: boolean = false;
  @Input() readOnly: boolean = false;
  @Input() editable: boolean = false;

  @Output() changed = new EventEmitter<any>();
  @ViewChild('container') containerRef!: ElementRef;

  value: any = null;
  private readonly cdr = inject(ChangeDetectorRef);
  private _onChange = (_: any) => {};
  private _onTouched = () => {};

  get panelStyle(): any {
    const width = this.containerRef?.nativeElement?.offsetWidth;
    return width ? { width: width + 'px' } : {};
  }

  writeValue(val: any): void {
    this.value = val;
    this.cdr.markForCheck();
  }

  registerOnChange(fn: any): void {
    this._onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this._onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    this.cdr.markForCheck();
  }

  onModelChange(val: any): void {
    this.value = val;
    this._onChange(val);
    this._onTouched();
    if (this.changed.observed) this.changed.emit(val);
  }
}
