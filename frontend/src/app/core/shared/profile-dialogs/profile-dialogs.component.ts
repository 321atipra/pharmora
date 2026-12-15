import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { DialogModule } from 'primeng/dialog';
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
 * The "My Profile" and "Store Information" pop-ups, opened from the user
 * menu through ProfileDialogService. Read-only — data is maintained in the DB.
 */
@Component({
  selector: 'app-profile-dialogs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, DialogModule, NgTemplateOutlet],
  templateUrl: './profile-dialogs.component.html',
  styleUrl: './profile-dialogs.component.scss',
})
export class ProfileDialogsComponent {
  readonly dialogs = inject(ProfileDialogService);
  private readonly settings = inject(SettingsService);

  /** Same mock user the sidebar shows (no user service yet). */
  readonly userName = 'Admin User';
  readonly userEmail = 'admin@pharmora.in';
  readonly userPhone = '9822012345';
  readonly initials = this.userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  readonly userItems: DetailItem[] = [
    { label: 'app.label.email', value: this.userEmail, icon: 'pi pi-envelope' },
    { label: 'app.label.phone', value: this.userPhone, icon: 'pi pi-phone' },
  ];

  /** Re-read each time the pop-up opens so edits in Settings show up. */
  readonly store = computed(() => {
    this.dialogs.storeOpen();
    this.dialogs.userOpen();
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
