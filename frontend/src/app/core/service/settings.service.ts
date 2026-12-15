import { Injectable, signal } from '@angular/core';
import {
  SettingGroup,
  StoreProfile,
  UpdateStoreProfileRequest,
} from '../interface/settings.interface';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly _groups = signal<SettingGroup[]>([
    {
      id: 1,
      name: 'Store Profile',
      description: 'Store name, drug license, GSTIN and contact details.',
      icon: 'pi pi-shop',
      updatedAt: '2026-07-01',
    },
    {
      id: 2,
      name: 'Tax & GST',
      description: 'Default GST slab, HSN behaviour and tax rounding rules.',
      icon: 'pi pi-percentage',
      updatedAt: '2026-06-24',
    },
    {
      id: 3,
      name: 'Invoice & Printing',
      description: 'Invoice prefix, print format and receipt footer.',
      icon: 'pi pi-print',
      updatedAt: '2026-06-18',
    },
    {
      id: 4,
      name: 'Notifications',
      description: 'Low-stock, expiry and payment reminder alerts.',
      icon: 'pi pi-bell',
      updatedAt: '2026-06-30',
    },
    {
      id: 5,
      name: 'Backup & Data',
      description: 'Automatic backup schedule and data retention policy.',
      icon: 'pi pi-database',
      updatedAt: '2026-05-29',
    },
  ]);

  private readonly _profile = signal<StoreProfile>({
    storeName: 'Pharmora Pharmacy',
    drugLicenseNo: 'MH-DL-20B-004521',
    gstin: '27AACCS4455G1Z2',
    address: '14 MG Road, Pune, Maharashtra 411001',
    phone: '9822012345',
    email: 'care@pharmora.in',
    ownerName: 'Rajesh Patil',
    pharmacistName: 'Meena Rao',
    pharmacistRegNo: 'MH-PH-58214',
    invoicePrefix: 'INV-',
    defaultGstSlab: 12,
    lowStockAlert: 10,
  });

  getAll(): SettingGroup[] {
    return this._groups();
  }

  getById(id: number): SettingGroup | undefined {
    return this._groups().find((g) => g.id === id);
  }

  getProfile(): StoreProfile {
    return this._profile();
  }

  update(id: number, payload: UpdateStoreProfileRequest): void {
    this._profile.update((current) => ({ ...current, ...payload }));
    this.touchGroup(id);
  }

  private touchGroup(id: number): void {
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');
    this._groups.update((groups) =>
      groups.map((g) => (g.id === id ? { ...g, updatedAt: today } : g)),
    );
  }
}
