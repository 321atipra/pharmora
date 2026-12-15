import { RecordStatus } from '@prisma/client';

/** Status as the frontend shows it. */
export type ApiStatus = 'Active' | 'Inactive';
export const API_STATUSES: ApiStatus[] = ['Active', 'Inactive'];

export function toApiStatus(status: RecordStatus): ApiStatus {
  return status === RecordStatus.ACTIVE ? 'Active' : 'Inactive';
}

export function toDbStatus(status: ApiStatus): RecordStatus {
  return status === 'Active' ? RecordStatus.ACTIVE : RecordStatus.INACTIVE;
}
