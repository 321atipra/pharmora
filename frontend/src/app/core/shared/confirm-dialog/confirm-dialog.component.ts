import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';

interface ConfirmDialogData {
  header?: string;
  headerIcon?: string;
  /** Illustration shown instead of the icon, e.g. 'assets/images/approve.svg'. */
  image?: string;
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
  imports: [],
  template: `
    <div class="confirm-dialog-body">
      @if (data.image) {
        <img class="confirm-image" [src]="data.image" alt="" />
      } @else if (data.headerIcon) {
        <span class="confirm-icon">
          <i [class]="data.headerIcon"></i>
        </span>
      }
      @if (data.header) {
        <div class="confirm-title">{{ data.header }}</div>
      }
      @if (data.message) {
        <p class="confirm-message">{{ data.message }}</p>
      }
      <div class="confirm-actions">
        <button type="button" class="confirm-cancel-btn" (click)="cancel()">
          @if (data.cancelIcon) {
            <i [class]="data.cancelIcon"></i>
          }
          {{ data.cancelButton || 'Cancel' }}
        </button>
        <button
          type="button"
          class="confirm-submit-btn"
          [class]="data.submitButtonClass || ''"
          (click)="submit()"
        >
          @if (data.submitIcon) {
            <i [class]="data.submitIcon"></i>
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
