import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { DataSyncService } from '../service/data-sync.service';

/** Waits until the API data is in the service caches before a page opens. */
export const dataResolver: ResolveFn<boolean> = async () => {
  await inject(DataSyncService).loadAll();
  return true;
};
