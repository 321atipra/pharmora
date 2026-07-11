import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';

interface ConfirmDialogData {
  header?: string;
  headerIcon?: string;
  message?: string;
  submitButton?: string;
  submitButtonClass?: string;
  submitIcon?: string;
  cancelButton?: string;
  cancelIcon?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule],
  template: `
    <div
      class="confirm-dialog-body flex flex-column align-items-center text-center gap-3 py-3 px-2"
    >
      @if (data.headerIcon) {
        <i
          [class]="data.headerIcon + ' confirm-dialog-icon'"
          style="font-size: 2.5rem;"
        ></i>
      }
      @if (data.message) {
        <p class="confirm-dialog-message m-0 text-700">{{ data.message }}</p>
      }
      <div class="flex justify-content-center gap-3 mt-3 w-full">
        <button
          type="button"
          pButton
          class="p-button-outlined p-button-secondary"
          (click)="cancel()"
        >
          @if (data.cancelIcon) {
            <i [class]="data.cancelIcon" class="mr-2"></i>
          }
          {{ data.cancelButton || 'Cancel' }}
        </button>
        <button
          type="button"
          pButton
          [class]="data.submitButtonClass || 'p-button-primary'"
          (click)="submit()"
        >
          @if (data.submitIcon) {
            <i [class]="data.submitIcon" class="mr-2"></i>
          }
          {{ data.submitButton || 'Confirm' }}
        </button>
      </div>
    </div>
  `,
})
export class ConfirmDialogComponent {
  private readonly ref = inject(DynamicDialogRef);
  private readonly config = inject(DynamicDialogConfig);

  get data(): ConfirmDialogData {
    return (this.config.data ?? {}) as ConfirmDialogData;
  }

  submit(): void {
    this.ref.close(true);
  }
  cancel(): void {
    this.ref.close(false);
  }
}
