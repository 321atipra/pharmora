import { Injectable, signal } from '@angular/core';

/** Opens the "My Profile" and "Store Information" pop-ups from any menu. */
@Injectable({ providedIn: 'root' })
export class ProfileDialogService {
  readonly userOpen = signal(false);
  readonly storeOpen = signal(false);

  openUser(): void {
    this.storeOpen.set(false);
    this.userOpen.set(true);
  }

  openStore(): void {
    this.userOpen.set(false);
    this.storeOpen.set(true);
  }
}
