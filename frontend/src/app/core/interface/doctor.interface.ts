export type DoctorStatus = 'Active' | 'Inactive';

export interface Doctor {
  id: number;
  name: string;
  /** Medical council registration number — unique per doctor. */
  registrationNo: string;
  specialization: string;
  qualification: string;
  /** Clinic or hospital the doctor practises at. */
  clinic: string;
  phone: string;
  email: string;
  address: string;
  status: DoctorStatus;
}

export type CreateDoctorRequest = Omit<Doctor, 'id'>;
