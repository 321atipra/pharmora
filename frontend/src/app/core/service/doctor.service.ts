import { Injectable, signal } from '@angular/core';
import { CreateDoctorRequest, Doctor } from '../interface/doctor.interface';

@Injectable({ providedIn: 'root' })
export class DoctorService {
  private readonly _items = signal<Doctor[]>([
    {
      id: 1,
      name: 'Dr. A. Menon',
      registrationNo: 'KMC-45821',
      specialization: 'General Physician',
      qualification: 'MBBS, MD',
      clinic: 'Menon Clinic',
      phone: '9845098765',
      email: 'menon.clinic@example.com',
      address: '22 MG Road, Bengaluru, Karnataka',
      status: 'Active',
    },
    {
      id: 2,
      name: 'Dr. Priya Nair',
      registrationNo: 'DMC-78213',
      specialization: 'Paediatrics',
      qualification: 'MBBS, DCH',
      clinic: 'City Children Hospital',
      phone: '9811076543',
      email: '',
      address: 'Sector 12, Dwarka, New Delhi',
      status: 'Active',
    },
    {
      id: 3,
      name: 'Dr. S. Mohanty',
      registrationNo: 'OMC-30415',
      specialization: 'Cardiology',
      qualification: 'MBBS, MD, DM',
      clinic: 'Sunrise Nursing Home',
      phone: '9437012345',
      email: 'smohanty@example.com',
      address: 'Saheed Nagar, Bhubaneswar, Odisha',
      status: 'Inactive',
    },
  ]);
  private nextId = 4;

  getAll(): Doctor[] {
    return this._items();
  }

  getById(id: number): Doctor | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** Registration number must be unique across doctors. */
  isRegistrationTaken(registrationNo: string, excludeId?: number): boolean {
    const value = registrationNo.trim().toLowerCase();
    if (!value) return false;
    return this._items().some(
      (i) => i.registrationNo.toLowerCase() === value && i.id !== excludeId,
    );
  }

  create(payload: CreateDoctorRequest): void {
    this._items.update((items) => [
      ...items,
      { ...payload, id: this.nextId++ },
    ]);
  }

  update(id: number, payload: Partial<CreateDoctorRequest>): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, ...payload } : i)),
    );
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
