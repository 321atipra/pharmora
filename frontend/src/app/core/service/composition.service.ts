import { Injectable, signal } from '@angular/core';
import {
  Composition,
  SaveCompositionRequest,
} from '../interface/composition.interface';

/** Generic name / composition master — prototype, in-memory (ARCH-05). */
@Injectable({ providedIn: 'root' })
export class CompositionService {
  private readonly _items = signal<Composition[]>([
    { id: 1, name: 'Aceclofenac', status: 'Active' },
    { id: 2, name: 'Albendazole', status: 'Active' },
    { id: 3, name: 'Alprazolam', status: 'Active' },
    { id: 4, name: 'Ambroxol', status: 'Active' },
    { id: 5, name: 'Amlodipine', usedFor: 'High blood pressure', status: 'Active' },
    { id: 6, name: 'Amoxicillin', usedFor: 'Bacterial infections', status: 'Active' },
    { id: 7, name: 'Atorvastatin', usedFor: 'High cholesterol', status: 'Active' },
    { id: 8, name: 'Azithromycin', usedFor: 'Bacterial infections', status: 'Active' },
    { id: 9, name: 'Caffeine', status: 'Active' },
    { id: 10, name: 'Calcium Carbonate', status: 'Active' },
    { id: 11, name: 'Cefixime', status: 'Active' },
    { id: 12, name: 'Cetirizine', usedFor: 'Allergy', status: 'Active' },
    { id: 13, name: 'Chlorpheniramine', status: 'Active' },
    { id: 14, name: 'Cholecalciferol (Vitamin D3)', status: 'Active' },
    { id: 15, name: 'Ciprofloxacin', status: 'Active' },
    { id: 16, name: 'Clavulanic Acid', status: 'Active' },
    { id: 17, name: 'Clopidogrel', status: 'Active' },
    { id: 18, name: 'Dextromethorphan', status: 'Active' },
    { id: 19, name: 'Diclofenac', status: 'Active' },
    { id: 20, name: 'Domperidone', status: 'Active' },
    { id: 21, name: 'Doxycycline', status: 'Active' },
    { id: 22, name: 'Folic Acid', status: 'Active' },
    { id: 23, name: 'Glimepiride', status: 'Active' },
    { id: 24, name: 'Guaifenesin', status: 'Active' },
    { id: 25, name: 'Ibuprofen', usedFor: 'Pain, inflammation', status: 'Active' },
    { id: 26, name: 'Insulin Glargine', status: 'Active' },
    { id: 27, name: 'Levocetirizine', status: 'Active' },
    { id: 28, name: 'Losartan', status: 'Active' },
    { id: 29, name: 'Metformin', usedFor: 'Type 2 diabetes', status: 'Active' },
    { id: 30, name: 'Metronidazole', status: 'Active' },
    { id: 31, name: 'Montelukast', status: 'Active' },
    { id: 32, name: 'Multivitamin', status: 'Active' },
    { id: 33, name: 'Omeprazole', status: 'Active' },
    { id: 34, name: 'Ondansetron', status: 'Active' },
    { id: 35, name: 'Oral Rehydration Salts', status: 'Active' },
    { id: 36, name: 'Pantoprazole', usedFor: 'Acidity, ulcers', status: 'Active' },
    { id: 37, name: 'Paracetamol', usedFor: 'Fever, pain', status: 'Active' },
    { id: 38, name: 'Phenylephrine', status: 'Active' },
    { id: 39, name: 'Ranitidine', status: 'Active' },
    { id: 40, name: 'Rosuvastatin', status: 'Active' },
    { id: 41, name: 'Salbutamol', usedFor: 'Asthma', status: 'Active' },
    { id: 42, name: 'Telmisartan', status: 'Active' },
    { id: 43, name: 'Zinc', status: 'Active' },
  ]);
  private nextId = 44;

  /** Read-only signal for lists. */
  readonly items = this._items.asReadonly();

  getAll(): Composition[] {
    return this._items();
  }

  /** Names offered in the medicine Composition picker. */
  activeNames(): string[] {
    return this._items()
      .filter((c) => c.status === 'Active')
      .map((c) => c.name);
  }

  /** Same name (case-insensitive) already exists, excluding one id. */
  isNameTaken(name: string, excludeId?: number): boolean {
    const key = name.trim().toLowerCase();
    return this._items().some(
      (c) => c.id !== excludeId && c.name.trim().toLowerCase() === key,
    );
  }

  create(payload: SaveCompositionRequest): Composition {
    const created: Composition = { ...payload, id: this.nextId++ };
    this._items.update((items) => [...items, created]);
    return created;
  }

  update(id: number, payload: SaveCompositionRequest): void {
    this._items.update((items) =>
      items.map((c) => (c.id === id ? { ...c, ...payload } : c)),
    );
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((c) => c.id !== id));
  }
}
