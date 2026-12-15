import { Injectable, inject, signal } from '@angular/core';
import { CreateDoctorRequest, Doctor } from '../interface/doctor.interface';
import { ApiService, str } from './api.service';
import type { Loadable } from './data-sync.service';

/** Doctor as GET /api/doctors returns it. */
interface DoctorDto {
  id: number;
  name: string;
  registrationNo: string;
  specialization: string | null;
  qualification: string | null;
  clinic: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: 'Active' | 'Inactive';
  prescriptionCount: number;
}

const toDoctor = (d: DoctorDto): Doctor => ({
  id: d.id,
  name: d.name,
  registrationNo: d.registrationNo,
  specialization: str(d.specialization),
  qualification: str(d.qualification),
  clinic: str(d.clinic),
  phone: str(d.phone),
  email: str(d.email),
  address: str(d.address),
  status: d.status,
});

/**
 * Doctors from the API, cached in a signal so screens can read them
 * synchronously. Changes go to the server first; the cache is updated only
 * when the server accepts them (errors are thrown to the caller).
 */
@Injectable({ providedIn: 'root' })
export class DoctorService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<Doctor[]>([]);
  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<DoctorDto[]>('doctors');
    this._items.set(rows.map(toDoctor));
  }

  getAll(): Doctor[] {
    return this._items();
  }

  getById(id: number): Doctor | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** Quick check for the form; the server enforces it as well. */
  isRegistrationTaken(registrationNo: string, excludeId?: number): boolean {
    const value = registrationNo.trim().toLowerCase();
    if (!value) return false;
    return this._items().some(
      (i) => i.registrationNo.toLowerCase() === value && i.id !== excludeId,
    );
  }

  async create(payload: CreateDoctorRequest): Promise<Doctor> {
    const saved = toDoctor(await this.api.post<DoctorDto>('doctors', payload));
    this._items.update((items) => [...items, saved]);
    return saved;
  }

  async update(id: number, payload: CreateDoctorRequest): Promise<Doctor> {
    const saved = toDoctor(await this.api.put<DoctorDto>(`doctors/${id}`, payload));
    this._items.update((items) => items.map((i) => (i.id === id ? saved : i)));
    return saved;
  }

  async delete(id: number): Promise<void> {
    await this.api.delete(`doctors/${id}`);
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
