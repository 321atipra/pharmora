import { Injectable, inject, signal } from '@angular/core';
import {
  CreateStaffRequest,
  Staff,
  StaffAddress,
  StaffGender,
} from '../interface/staff.interface';
import { ApiService } from './api.service';
import type { Loadable } from './data-sync.service';

/** Staff member as the API returns it. */
interface StaffDto {
  id: number;
  name: string;
  employeeId: string;
  phone: string;
  email: string | null;
  joiningDate: string;
  gender: string | null;
  dateOfBirth: string | null;
  permanentAddress: StaffAddress | null;
  communicationAddress: StaffAddress | null;
  sameAsPermanent: boolean;
  pan: string | null;
  /** Masked in GET /api/staff; full in GET /api/staff/:id and save responses. */
  aadhaar: string | null;
  status: 'Active' | 'Inactive';
}

const toStaff = (d: StaffDto): Staff => ({
  id: d.id,
  name: d.name,
  employeeId: d.employeeId,
  phone: d.phone,
  email: d.email ?? '',
  joiningDate: d.joiningDate,
  gender: (d.gender as StaffGender | null) ?? undefined,
  dateOfBirth: d.dateOfBirth ?? undefined,
  permanentAddress: d.permanentAddress ?? undefined,
  communicationAddress: d.communicationAddress ?? undefined,
  sameAsPermanent: d.sameAsPermanent,
  pan: d.pan ?? undefined,
  aadhaar: d.aadhaar ?? undefined,
  status: d.status,
});

/** The list cache only ever holds masked Aadhaar numbers, like GET /api/staff. */
const masked = (s: Staff): Staff => ({
  ...s,
  aadhaar:
    s.aadhaar && /^\d{12}$/.test(s.aadhaar)
      ? `XXXX XXXX ${s.aadhaar.slice(-4)}`
      : s.aadhaar,
});

/** Exactly the fields AddressDto accepts. */
const toAddress = (a: StaffAddress | undefined) =>
  a
    ? {
        houseStreet: a.houseStreet,
        areaLocality: a.areaLocality,
        landmark: a.landmark,
        city: a.city,
        district: a.district,
        state: a.state,
        pincode: a.pincode,
      }
    : undefined;

/** Exactly the fields SaveStaffDto accepts. */
const toBody = (p: CreateStaffRequest) => ({
  name: p.name,
  employeeId: p.employeeId,
  phone: p.phone,
  email: p.email,
  joiningDate: p.joiningDate,
  gender: p.gender,
  dateOfBirth: p.dateOfBirth,
  permanentAddress: toAddress(p.permanentAddress),
  communicationAddress: p.sameAsPermanent
    ? undefined
    : toAddress(p.communicationAddress),
  sameAsPermanent: p.sameAsPermanent,
  pan: p.pan,
  aadhaar: p.aadhaar,
  status: p.status,
});

/**
 * Staff from the API, cached in a signal so screens can read them
 * synchronously (Aadhaar masked). The edit form loads the full record with
 * `fetch`. Changes go to the server first; the cache is updated only when
 * the server accepts them (errors are thrown to the caller).
 */
@Injectable({ providedIn: 'root' })
export class StaffService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<Staff[]>([]);
  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<StaffDto[]>('staff');
    this._items.set(rows.map(toStaff));
  }

  getAll(): Staff[] {
    return this._items();
  }

  getById(id: number): Staff | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** One staff member with the full Aadhaar number (for the edit form). */
  async fetch(id: number): Promise<Staff> {
    return toStaff(await this.api.get<StaffDto>(`staff/${id}`));
  }

  async create(payload: CreateStaffRequest): Promise<Staff> {
    const saved = toStaff(await this.api.post<StaffDto>('staff', toBody(payload)));
    this._items.update((items) => [...items, masked(saved)]);
    return saved;
  }

  async update(id: number, payload: CreateStaffRequest): Promise<Staff> {
    const saved = toStaff(
      await this.api.put<StaffDto>(`staff/${id}`, toBody(payload)),
    );
    this._items.update((items) =>
      items.map((i) => (i.id === id ? masked(saved) : i)),
    );
    return saved;
  }

  async delete(id: number): Promise<void> {
    await this.api.delete(`staff/${id}`);
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
