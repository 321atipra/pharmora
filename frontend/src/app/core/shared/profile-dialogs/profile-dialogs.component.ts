import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { ChangePasswordComponent } from '@/pages/auth/change-password/change-password.component';
import { ProfileDialogService } from '@/core/service/profile-dialog.service';
import { SettingsService } from '@/core/service/settings.service';

interface DetailItem {
  label: string;
  value: string;
  icon: string;
  /** Spans the full row (long values such as the address). */
  wide?: boolean;
}

/**
 * The user-menu pop-ups (Store Information, Change Password), opened
 * through ProfileDialogService. Read-only — data is maintained in the DB.
 */
@Component({
  selector: 'app-profile-dialogs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, DialogModule, ToastModule, ChangePasswordComponent],
  templateUrl: './profile-dialogs.component.html',
  styleUrl: './profile-dialogs.component.scss',
})
export class ProfileDialogsComponent {
  readonly dialogs = inject(ProfileDialogService);
  private readonly settings = inject(SettingsService);

  /** Re-read each time the pop-up opens so edits in Settings show up. */
  readonly store = computed(() => {
    this.dialogs.storeOpen();
    return this.settings.getProfile();
  });

  readonly storeItems = computed<DetailItem[]>(() => {
    const s = this.store();
    return [
      { label: 'app.label.drug.license.no', value: s.drugLicenseNo, icon: 'fa-solid fa-file-medical' },
      { label: 'app.label.gstin', value: s.gstin, icon: 'pi pi-file' },
      { label: 'app.label.owner.name', value: s.ownerName ?? '', icon: 'pi pi-user' },
      { label: 'app.label.pharmacist.name', value: s.pharmacistName ?? '', icon: 'pi pi-user-plus' },
      { label: 'app.label.pharmacist.reg.no', value: s.pharmacistRegNo ?? '', icon: 'pi pi-id-card' },
      { label: 'app.label.invoice.prefix', value: s.invoicePrefix, icon: 'pi pi-hashtag' },
      { label: 'app.label.phone', value: s.phone, icon: 'pi pi-phone' },
      { label: 'app.label.email', value: s.email, icon: 'pi pi-envelope' },
      { label: 'app.label.address', value: s.address, icon: 'pi pi-map-marker', wide: true },
    ];
  });
}
