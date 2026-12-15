import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import {
  SettingGroup,
  StoreProfile,
  UpdateStoreProfileRequest,
} from '../interface/settings.interface';
import { ApiService, str } from './api.service';
import type { Loadable } from './data-sync.service';

/** Store settings as GET/PUT /api/settings/store return them. */
interface StoreSettingsDto {
  id: number;
  storeName: string;
  drugLicenseNo: string;
  gstin: string;
  address: string;
  phone: string;
  email: string;
  ownerName: string | null;
  pharmacistName: string | null;
  pharmacistRegNo: string | null;
  invoicePrefix: string;
  nearExpiryDays: number;
  updatedAt: string;
}

/** Shown until the store details are saved for the first time. */
const EMPTY_PROFILE: StoreProfile = {
  storeName: '',
  drugLicenseNo: '',
  gstin: '',
  address: '',
  phone: '',
  email: '',
  ownerName: '',
  pharmacistName: '',
  pharmacistRegNo: '',
  invoicePrefix: 'INV',
  nearExpiryDays: 90,
};

/**
 * The settings screens. All of them edit the one store-settings record the
 * API keeps, so every group shows that record's last-saved date.
 */
const SETTING_GROUPS: Omit<SettingGroup, 'updatedAt'>[] = [
  {
    id: 1,
    name: 'Store Profile',
    description: 'Store name, drug license, GSTIN and contact details.',
    icon: 'pi pi-shop',
  },
  {
    id: 2,
    name: 'Tax & GST',
    description: 'Default GST slab, HSN behaviour and tax rounding rules.',
    icon: 'pi pi-percentage',
  },
  {
    id: 3,
    name: 'Invoice & Printing',
    description: 'Invoice prefix, print format and receipt footer.',
    icon: 'pi pi-print',
  },
  {
    id: 4,
    name: 'Notifications',
    description: 'Low-stock, expiry and payment reminder alerts.',
    icon: 'pi pi-bell',
  },
  {
    id: 5,
    name: 'Backup & Data',
    description: 'Automatic backup schedule and data retention policy.',
    icon: 'pi pi-database',
  },
];

const toProfile = (d: StoreSettingsDto): StoreProfile => ({
  storeName: d.storeName,
  drugLicenseNo: d.drugLicenseNo,
  gstin: d.gstin,
  address: d.address,
  phone: d.phone,
  email: d.email,
  ownerName: str(d.ownerName),
  pharmacistName: str(d.pharmacistName),
  pharmacistRegNo: str(d.pharmacistRegNo),
  invoicePrefix: d.invoicePrefix,
  nearExpiryDays: d.nearExpiryDays,
  updatedAt: d.updatedAt,
});

/** Exactly the fields StoreSettingsDto accepts. */
const toBody = (p: UpdateStoreProfileRequest) => ({
  storeName: p.storeName,
  drugLicenseNo: p.drugLicenseNo,
  gstin: p.gstin,
  address: p.address,
  phone: p.phone,
  email: p.email,
  ownerName: p.ownerName,
  pharmacistName: p.pharmacistName,
  pharmacistRegNo: p.pharmacistRegNo,
  invoicePrefix: p.invoicePrefix,
  nearExpiryDays: p.nearExpiryDays,
});

/** Store settings from the API, cached in a signal for synchronous reads. */
@Injectable({ providedIn: 'root' })
export class SettingsService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _profile = signal<StoreProfile>(EMPTY_PROFILE);
  readonly profile = this._profile.asReadonly();

  async load(): Promise<void> {
    try {
      this._profile.set(
        toProfile(await this.api.get<StoreSettingsDto>('settings/store')),
      );
    } catch (err) {
      // 404 = the store has not been set up yet; start from blank details
      if (err instanceof HttpErrorResponse && err.status === 404) {
        this._profile.set(EMPTY_PROFILE);
        return;
      }
      throw err;
    }
  }

  getAll(): SettingGroup[] {
    const updatedAt = (this._profile().updatedAt ?? '').slice(0, 10);
    return SETTING_GROUPS.map((g) => ({ ...g, updatedAt }));
  }

  getById(id: number): SettingGroup | undefined {
    return this.getAll().find((g) => g.id === id);
  }

  getProfile(): StoreProfile {
    return this._profile();
  }

  /** Saves the store details (fields not on the form keep their saved values). */
  async update(payload: Partial<UpdateStoreProfileRequest>): Promise<StoreProfile> {
    const body = toBody({ ...this._profile(), ...payload });
    const saved = toProfile(
      await this.api.put<StoreSettingsDto>('settings/store', body),
    );
    this._profile.set(saved);
    return saved;
  }
}
