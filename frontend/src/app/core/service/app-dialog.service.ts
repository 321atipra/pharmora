import { inject, Injectable, Type } from '@angular/core';
import {
  DialogService,
  DynamicDialogConfig,
  DynamicDialogRef,
} from 'primeng/dynamicdialog';

@Injectable({ providedIn: 'root' })
export class AppDialogService {
  private readonly dialogService = inject(DialogService);
  private ref?: DynamicDialogRef;

  /**
   * Opens a component inside a PrimeNG DynamicDialog.
   * When the dialog closes with a truthy result, `onSuccess` is invoked with that result.
   */
  open<T>(
    component: Type<T>,
    config: DynamicDialogConfig,
    onSuccess?: (result: unknown) => void,
  ): DynamicDialogRef {
    const merged: DynamicDialogConfig = {
      modal: true,
      closable: true,
      dismissableMask: true,
      width: '30rem',
      breakpoints: { '960px': '75vw', '640px': '90vw' },
      ...config,
    };

    this.ref = this.dialogService.open(component, merged);

    this.ref.onClose.subscribe((result: unknown) => {
      if (result && onSuccess) onSuccess(result);
    });

    return this.ref;
  }
}
