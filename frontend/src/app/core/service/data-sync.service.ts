import { Injectable, Injector, Type, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { apiError } from './api.service';
import { AuditService } from './audit.service';
import { BatchService } from './batch.service';
import { CategoryService } from './category.service';
import { CompositionService } from './composition.service';
import { CustomerService } from './customer.service';
import { DoctorService } from './doctor.service';
import { InventoryService } from './inventory.service';
import { MedicineService } from './medicine.service';
import { NotificationService } from './notification.service';
import { PackUnitService } from './pack-unit.service';
import { PurchaseService } from './purchase.service';
import { SalesService } from './sales.service';
import { SettingsService } from './settings.service';
import { StaffService } from './staff.service';
import { StockInService } from './stock-in.service';
import { SupplierService } from './supplier.service';

/** A service that keeps a cache of server data. */
export interface Loadable {
  /** Fetches the service's data from the API into its signal cache. */
  load(): Promise<void>;
}

/** Cache names other services use to ask for a reload after a change. */
const REGISTRY = {
  settings: SettingsService,
  packUnit: PackUnitService,
  composition: CompositionService,
  category: CategoryService,
  medicine: MedicineService,
  supplier: SupplierService,
  customer: CustomerService,
  doctor: DoctorService,
  staff: StaffService,
  purchase: PurchaseService,
  stockIn: StockInService,
  batch: BatchService,
  inventory: InventoryService,
  sales: SalesService,
  notification: NotificationService,
  audit: AuditService,
} satisfies Record<string, Type<Loadable>>;

export type CacheName = keyof typeof REGISTRY;

/**
 * Fills every service's cache from the API after login (screens read the
 * caches synchronously), and reloads caches after a change on the server
 * touched them (e.g. posting a stock-in changes batches and the ledger).
 *
 * Services are looked up lazily through the injector, so a service can
 * inject this one without a circular dependency.
 */
@Injectable({ providedIn: 'root' })
export class DataSyncService {
  private readonly injector = inject(Injector);
  private readonly messages = inject(MessageService);
  private loaded: Promise<void> | null = null;

  readonly ready = signal(false);

  /** Loads everything once per login; later calls reuse the same promise. */
  loadAll(): Promise<void> {
    this.loaded ??= this.refresh(...(Object.keys(REGISTRY) as CacheName[]))
      .then(() => this.ready.set(true))
      .catch((err: unknown) => {
        this.loaded = null;
        this.messages.add({
          severity: 'error',
          summary: 'Could not load data',
          detail: apiError(err),
          life: 8000,
        });
      });
    return this.loaded;
  }

  /** Reloads the named caches in parallel. */
  async refresh(...names: CacheName[]): Promise<void> {
    await Promise.all(names.map((n) => this.injector.get(REGISTRY[n]).load()));
  }

  /** Forget loaded data (on logout). */
  reset(): void {
    this.loaded = null;
    this.ready.set(false);
  }
}
