/**
 * Dropdown lists kept in the lookup_values master table.
 * `defaults` seed a new database; `system` values are ones the code relies
 * on (e.g. the Credit customer type), so they can't be renamed, switched
 * off or deleted. `maxLength` matches the column the value is stored in.
 */
export interface LookupTypeConfig {
  label: string;
  numeric: boolean;
  maxLength: number;
  defaults: readonly string[];
  system: readonly string[];
}

export const LOOKUP_TYPES = {
  MEDICINE_TYPE: {
    label: 'Medicine Type',
    numeric: false,
    maxLength: 30,
    defaults: [
      'Tablet',
      'Capsule',
      'Syrup',
      'Suspension',
      'Injection',
      'Drops',
      'Cream',
      'Ointment',
      'Gel',
      'Lotion',
      'Powder',
      'Sachet',
      'Inhaler',
      'Spray',
      'Other',
    ],
    system: [],
  },
  PACK_TYPE: {
    label: 'Pack Type',
    numeric: false,
    maxLength: 30,
    defaults: [
      'Strip',
      'Bottle',
      'Box',
      'Tube',
      'Vial',
      'Ampoule',
      'Sachet',
      'Jar',
      'Pouch',
      'Other',
    ],
    system: [],
  },
  BASE_UNIT: {
    label: 'Base Unit',
    numeric: false,
    maxLength: 30,
    defaults: ['Tablets', 'Capsules', 'ml', 'g', 'Units', 'Doses', 'Pieces'],
    system: [],
  },
  GST_SLAB: {
    label: 'GST Slab (%)',
    numeric: true,
    maxLength: 3,
    defaults: ['0', '5', '12', '18', '28'],
    system: [],
  },
  PAYMENT_TERM: {
    label: 'Supplier Payment Term',
    numeric: false,
    maxLength: 20,
    defaults: [
      'Advance',
      'COD',
      'Net 15',
      'Net 30',
      'Net 45',
      'Net 60',
      'Net 90',
    ],
    system: ['Net 30'],
  },
  CUSTOMER_TYPE: {
    label: 'Customer Type',
    numeric: false,
    maxLength: 20,
    defaults: ['Walk-in', 'Registered', 'Credit'],
    system: ['Walk-in', 'Registered', 'Credit'],
  },
  SALE_PAYMENT_MODE: {
    label: 'Billing Payment Mode',
    numeric: false,
    maxLength: 20,
    defaults: ['Cash', 'Card', 'UPI', 'Credit'],
    system: ['Cash', 'Credit'],
  },
  PAYMENT_MODE: {
    label: 'Payment Mode',
    numeric: false,
    maxLength: 20,
    defaults: ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Cheque'],
    system: ['Cash'],
  },
  GENDER: {
    label: 'Gender',
    numeric: false,
    maxLength: 10,
    defaults: ['Male', 'Female', 'Other'],
    system: [],
  },
  STATE: {
    label: 'State',
    numeric: false,
    maxLength: 60,
    defaults: [
      'Andaman and Nicobar Islands',
      'Andhra Pradesh',
      'Arunachal Pradesh',
      'Assam',
      'Bihar',
      'Chandigarh',
      'Chhattisgarh',
      'Dadra and Nagar Haveli and Daman and Diu',
      'Delhi',
      'Goa',
      'Gujarat',
      'Haryana',
      'Himachal Pradesh',
      'Jammu and Kashmir',
      'Jharkhand',
      'Karnataka',
      'Kerala',
      'Ladakh',
      'Lakshadweep',
      'Madhya Pradesh',
      'Maharashtra',
      'Manipur',
      'Meghalaya',
      'Mizoram',
      'Nagaland',
      'Odisha',
      'Puducherry',
      'Punjab',
      'Rajasthan',
      'Sikkim',
      'Tamil Nadu',
      'Telangana',
      'Tripura',
      'Uttar Pradesh',
      'Uttarakhand',
      'West Bengal',
    ],
    system: [],
  },
} satisfies Record<string, LookupTypeConfig>;

export type LookupType = keyof typeof LOOKUP_TYPES;
export const LOOKUP_TYPE_KEYS = Object.keys(LOOKUP_TYPES) as LookupType[];

export const lookupKey = (value: string): string => value.trim().toLowerCase();
