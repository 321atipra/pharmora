import { Injectable, signal } from '@angular/core';

/** Opens the user-menu pop-ups (Store Information, Change Password). */
@Injectable({ providedIn: 'root' })
export class ProfileDialogService {
  readonly storeOpen = signal(false);
  readonly passwordOpen = signal(false);

  openStore(): void {
    this.passwordOpen.set(false);
    this.storeOpen.set(true);
  }

  openPassword(): void {
    this.storeOpen.set(false);
    this.passwordOpen.set(true);
  }
}
