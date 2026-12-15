/**
 * A larger data set for trying reports, stock and billing screens:
 * extra categories, ~45 medicines, suppliers, customers, doctors and staff,
 * purchase orders and posted stock-ins over the last ~100 days, about 150
 * bills spread over the last 90 days, payments and alerts.
 *
 * Goes through the real services, like seed-demo.ts, so stock, ledgers,
 * numbering and GST follow the API rules. Needs `npm run db:seed` first;
 * works with or without the demo data.
 *
 *   npm run db:seed:bulk
 *
 * Runs once: it stops if its first supplier already exists. Random choices
 * use a fixed seed, so every run on a fresh database gives the same data.
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { CategoryService } from '../src/category/category.service';
import { CustomerService } from '../src/customer/customer.service';
import { DoctorService } from '../src/doctor/doctor.service';
import { MedicineService } from '../src/medicine/medicine.service';
import { NotificationService } from '../src/notification/notification.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { PurchaseOrderService } from '../src/purchase-order/purchase-order.service';
import { SalesService } from '../src/sales/sales.service';
import { StaffService } from '../src/staff/staff.service';
import { StockInService } from '../src/stock-in/stock-in.service';
import type { SupplierView } from '../src/supplier/supplier.dto';
import { SupplierService } from '../src/supplier/supplier.service';

const MARKER_SUPPLIER = 'Lifeline Pharma Distributors';

/** yyyy-MM-dd, `days` from today (negative = past). */
function day(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

/** Small seeded random generator (mulberry32), so runs repeat exactly. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(20261215);
const int = (min: number, max: number): number =>
  min + Math.floor(rand() * (max - min + 1));
const pick = <T>(items: readonly T[]): T => items[int(0, items.length - 1)];
const round2 = (n: number): number => Math.round(n * 100) / 100;

type Schedule = 'OTC' | 'H' | 'H1' | 'X';

interface MedicineSeed {
  brand: string;
  strength: string;
  maker: string;
  sub: string;
  generics: string[];
  schedule: Schedule;
  pack: [string, number, string];
  type: string;
  mrp: number;
  reorder: number;
  rack: string;
  /** how the stock should look today */
  stock?: 'low' | 'out' | 'expired' | 'near-expiry';
}

/** New sub-categories (parent → children with GST %). */
const NEW_CATEGORIES: { parent: string; children: [string, number][] }[] = [
  {
    parent: 'Antibiotics',
    children: [
      ['Fluoroquinolones', 12],
      ['Tetracyclines', 12],
      ['Antiprotozoals', 12],
    ],
  },
  {
    parent: 'Antiallergics',
    children: [
      ['Antihistamines', 12],
      ['Leukotriene Antagonists', 12],
    ],
  },
  {
    parent: 'Cardiovascular',
    children: [
      ['Antihypertensives', 12],
      ['Statins', 12],
      ['Antiplatelets', 12],
    ],
  },
  {
    parent: 'Respiratory',
    children: [
      ['Cough & Cold', 12],
      ['Bronchodilators', 12],
    ],
  },
  {
    parent: 'Gastrointestinal',
    children: [
      ['Antiemetics', 12],
      ['Anthelmintics', 12],
      ['Oral Rehydration', 5],
    ],
  },
];

const MEDICINES: MedicineSeed[] = [
  {
    brand: 'Calpol',
    strength: '500mg',
    maker: 'GSK',
    sub: 'Antipyretics',
    generics: ['Paracetamol'],
    schedule: 'OTC',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 15.5,
    reorder: 40,
    rack: 'A1-01',
  },
  {
    brand: 'Crocin Advance',
    strength: '500mg',
    maker: 'GSK',
    sub: 'Antipyretics',
    generics: ['Paracetamol'],
    schedule: 'OTC',
    pack: ['Strip', 20, 'Tablets'],
    type: 'Tablet',
    mrp: 30,
    reorder: 40,
    rack: 'A1-02',
  },
  {
    brand: 'Calpol Syrup',
    strength: '120mg/5ml',
    maker: 'GSK',
    sub: 'Antipyretics',
    generics: ['Paracetamol'],
    schedule: 'OTC',
    pack: ['Bottle', 60, 'ml'],
    type: 'Syrup',
    mrp: 42,
    reorder: 15,
    rack: 'A2-01',
  },
  {
    brand: 'Sinarest',
    strength: '500mg',
    maker: 'Centaur',
    sub: 'Antipyretics',
    generics: ['Paracetamol', 'Phenylephrine', 'Chlorpheniramine', 'Caffeine'],
    schedule: 'OTC',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 64,
    reorder: 25,
    rack: 'A1-04',
  },
  {
    brand: 'Combiflam',
    strength: '400/325mg',
    maker: 'Sanofi',
    sub: 'NSAIDs',
    generics: ['Ibuprofen', 'Paracetamol'],
    schedule: 'OTC',
    pack: ['Strip', 20, 'Tablets'],
    type: 'Tablet',
    mrp: 44,
    reorder: 40,
    rack: 'A1-06',
  },
  {
    brand: 'Voveran',
    strength: '50mg',
    maker: 'Novartis',
    sub: 'NSAIDs',
    generics: ['Diclofenac'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 38,
    reorder: 20,
    rack: 'A1-07',
  },
  {
    brand: 'Zerodol-P',
    strength: '100/325mg',
    maker: 'Ipca',
    sub: 'NSAIDs',
    generics: ['Aceclofenac', 'Paracetamol'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 72,
    reorder: 25,
    rack: 'A1-08',
  },
  {
    brand: 'Volini Gel',
    strength: '1.16%',
    maker: 'Sun Pharma',
    sub: 'NSAIDs',
    generics: ['Diclofenac'],
    schedule: 'OTC',
    pack: ['Tube', 30, 'g'],
    type: 'Gel',
    mrp: 155,
    reorder: 10,
    rack: 'A3-01',
  },
  {
    brand: 'Augmentin Duo',
    strength: '625mg',
    maker: 'GSK',
    sub: 'Penicillins',
    generics: ['Amoxicillin', 'Clavulanic Acid'],
    schedule: 'H',
    pack: ['Strip', 6, 'Tablets'],
    type: 'Tablet',
    mrp: 204,
    reorder: 15,
    rack: 'B2-01',
  },
  {
    brand: 'Novamox',
    strength: '250mg',
    maker: 'Cipla',
    sub: 'Penicillins',
    generics: ['Amoxicillin'],
    schedule: 'H',
    pack: ['Strip', 10, 'Capsules'],
    type: 'Capsule',
    mrp: 58,
    reorder: 20,
    rack: 'B2-02',
    stock: 'expired',
  },
  {
    brand: 'Azee',
    strength: '500mg',
    maker: 'Cipla',
    sub: 'Macrolides',
    generics: ['Azithromycin'],
    schedule: 'H1',
    pack: ['Strip', 6, 'Tablets'],
    type: 'Tablet',
    mrp: 132,
    reorder: 15,
    rack: 'B3-01',
  },
  {
    brand: 'Taxim-O',
    strength: '200mg',
    maker: 'Alkem',
    sub: 'Cephalosporins',
    generics: ['Cefixime'],
    schedule: 'H1',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 109,
    reorder: 15,
    rack: 'B4-01',
  },
  {
    brand: 'Zifi',
    strength: '200mg',
    maker: 'FDC',
    sub: 'Cephalosporins',
    generics: ['Cefixime'],
    schedule: 'H1',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 98,
    reorder: 15,
    rack: 'B4-02',
    stock: 'low',
  },
  {
    brand: 'Ciplox',
    strength: '500mg',
    maker: 'Cipla',
    sub: 'Fluoroquinolones',
    generics: ['Ciprofloxacin'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 46,
    reorder: 20,
    rack: 'B5-01',
  },
  {
    brand: 'Doxy-1',
    strength: '100mg',
    maker: 'USV',
    sub: 'Tetracyclines',
    generics: ['Doxycycline'],
    schedule: 'H',
    pack: ['Strip', 10, 'Capsules'],
    type: 'Capsule',
    mrp: 112,
    reorder: 15,
    rack: 'B5-02',
  },
  {
    brand: 'Flagyl',
    strength: '400mg',
    maker: 'Abbott',
    sub: 'Antiprotozoals',
    generics: ['Metronidazole'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 26,
    reorder: 20,
    rack: 'B5-03',
  },
  {
    brand: 'Omez',
    strength: '20mg',
    maker: "Dr. Reddy's",
    sub: 'Proton Pump Inhibitors',
    generics: ['Omeprazole'],
    schedule: 'H',
    pack: ['Strip', 10, 'Capsules'],
    type: 'Capsule',
    mrp: 59,
    reorder: 30,
    rack: 'C1-01',
  },
  {
    brand: 'Pantocid',
    strength: '40mg',
    maker: 'Sun Pharma',
    sub: 'Proton Pump Inhibitors',
    generics: ['Pantoprazole'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 165,
    reorder: 25,
    rack: 'C1-02',
  },
  {
    brand: 'Pan-D',
    strength: '40/30mg',
    maker: 'Alkem',
    sub: 'Proton Pump Inhibitors',
    generics: ['Pantoprazole', 'Domperidone'],
    schedule: 'H',
    pack: ['Strip', 10, 'Capsules'],
    type: 'Capsule',
    mrp: 199,
    reorder: 25,
    rack: 'C1-03',
  },
  {
    brand: 'Rantac',
    strength: '150mg',
    maker: 'JB Chemicals',
    sub: 'H2 Blockers',
    generics: ['Ranitidine'],
    schedule: 'H',
    pack: ['Strip', 30, 'Tablets'],
    type: 'Tablet',
    mrp: 48,
    reorder: 20,
    rack: 'C2-01',
    stock: 'out',
  },
  {
    brand: 'Shelcal',
    strength: '500mg',
    maker: 'Torrent',
    sub: 'Fat Soluble',
    generics: ['Calcium Carbonate', 'Cholecalciferol (Vitamin D3)'],
    schedule: 'OTC',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 118,
    reorder: 20,
    rack: 'E1-01',
  },
  {
    brand: 'Calcirol',
    strength: '60000IU',
    maker: 'Cadila',
    sub: 'Fat Soluble',
    generics: ['Cholecalciferol (Vitamin D3)'],
    schedule: 'OTC',
    pack: ['Sachet', 1, 'Units'],
    type: 'Sachet',
    mrp: 62,
    reorder: 20,
    rack: 'E1-02',
  },
  {
    brand: 'Becosules',
    strength: '',
    maker: 'Pfizer',
    sub: 'Water Soluble',
    generics: ['Multivitamin'],
    schedule: 'OTC',
    pack: ['Strip', 10, 'Capsules'],
    type: 'Capsule',
    mrp: 48,
    reorder: 30,
    rack: 'E2-01',
  },
  {
    brand: 'Folvite',
    strength: '5mg',
    maker: 'Pfizer',
    sub: 'Water Soluble',
    generics: ['Folic Acid'],
    schedule: 'OTC',
    pack: ['Strip', 30, 'Tablets'],
    type: 'Tablet',
    mrp: 112,
    reorder: 10,
    rack: 'E2-02',
    stock: 'near-expiry',
  },
  {
    brand: 'Zincovit',
    strength: '',
    maker: 'Apex Labs',
    sub: 'Water Soluble',
    generics: ['Multivitamin', 'Zinc'],
    schedule: 'OTC',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 115,
    reorder: 20,
    rack: 'E2-03',
  },
  {
    brand: 'Glycomet GP1',
    strength: '500/1mg',
    maker: 'USV',
    sub: 'Biguanides',
    generics: ['Metformin', 'Glimepiride'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 112,
    reorder: 30,
    rack: 'D1-03',
  },
  {
    brand: 'Obimet',
    strength: '500mg',
    maker: 'Abbott',
    sub: 'Biguanides',
    generics: ['Metformin'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 21,
    reorder: 30,
    rack: 'D1-04',
  },
  {
    brand: 'Basalog',
    strength: '100IU/ml',
    maker: 'Biocon',
    sub: 'Insulins',
    generics: ['Insulin Glargine'],
    schedule: 'H',
    pack: ['Vial', 10, 'ml'],
    type: 'Injection',
    mrp: 590,
    reorder: 5,
    rack: 'F1-02',
  },
  {
    brand: 'Restyl',
    strength: '0.25mg',
    maker: 'Cipla',
    sub: 'Benzodiazepines',
    generics: ['Alprazolam'],
    schedule: 'X',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 28,
    reorder: 10,
    rack: 'G1-02',
  },
  {
    brand: 'Cetzine',
    strength: '10mg',
    maker: 'GSK',
    sub: 'Antihistamines',
    generics: ['Cetirizine'],
    schedule: 'OTC',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 22,
    reorder: 30,
    rack: 'H1-01',
  },
  {
    brand: 'Levocet',
    strength: '5mg',
    maker: "Dr. Reddy's",
    sub: 'Antihistamines',
    generics: ['Levocetirizine'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 34,
    reorder: 25,
    rack: 'H1-02',
  },
  {
    brand: 'Montair LC',
    strength: '10/5mg',
    maker: 'Cipla',
    sub: 'Leukotriene Antagonists',
    generics: ['Montelukast', 'Levocetirizine'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 210,
    reorder: 20,
    rack: 'H1-03',
  },
  {
    brand: 'Amlong',
    strength: '5mg',
    maker: 'Micro Labs',
    sub: 'Antihypertensives',
    generics: ['Amlodipine'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 45,
    reorder: 25,
    rack: 'J1-01',
  },
  {
    brand: 'Telma',
    strength: '40mg',
    maker: 'Glenmark',
    sub: 'Antihypertensives',
    generics: ['Telmisartan'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 234,
    reorder: 25,
    rack: 'J1-02',
  },
  {
    brand: 'Losar',
    strength: '50mg',
    maker: 'Unichem',
    sub: 'Antihypertensives',
    generics: ['Losartan'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 96,
    reorder: 20,
    rack: 'J1-03',
    stock: 'low',
  },
  {
    brand: 'Atorva',
    strength: '10mg',
    maker: 'Zydus',
    sub: 'Statins',
    generics: ['Atorvastatin'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 128,
    reorder: 20,
    rack: 'J2-01',
  },
  {
    brand: 'Rosuvas',
    strength: '10mg',
    maker: 'Sun Pharma',
    sub: 'Statins',
    generics: ['Rosuvastatin'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 262,
    reorder: 15,
    rack: 'J2-02',
  },
  {
    brand: 'Clopilet',
    strength: '75mg',
    maker: 'Sun Pharma',
    sub: 'Antiplatelets',
    generics: ['Clopidogrel'],
    schedule: 'H',
    pack: ['Strip', 15, 'Tablets'],
    type: 'Tablet',
    mrp: 118,
    reorder: 15,
    rack: 'J2-03',
  },
  {
    brand: 'Ascoril LS',
    strength: '100ml',
    maker: 'Glenmark',
    sub: 'Cough & Cold',
    generics: ['Ambroxol', 'Guaifenesin', 'Salbutamol'],
    schedule: 'H',
    pack: ['Bottle', 100, 'ml'],
    type: 'Syrup',
    mrp: 118,
    reorder: 15,
    rack: 'K1-01',
  },
  {
    brand: 'Benadryl Cough',
    strength: '100ml',
    maker: 'J&J',
    sub: 'Cough & Cold',
    generics: ['Dextromethorphan', 'Chlorpheniramine'],
    schedule: 'OTC',
    pack: ['Bottle', 100, 'ml'],
    type: 'Syrup',
    mrp: 125,
    reorder: 15,
    rack: 'K1-02',
  },
  {
    brand: 'Asthalin',
    strength: '4mg',
    maker: 'Cipla',
    sub: 'Bronchodilators',
    generics: ['Salbutamol'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 14,
    reorder: 20,
    rack: 'K2-01',
  },
  {
    brand: 'Emeset',
    strength: '4mg',
    maker: 'Cipla',
    sub: 'Antiemetics',
    generics: ['Ondansetron'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 58,
    reorder: 20,
    rack: 'L1-01',
  },
  {
    brand: 'Domstal',
    strength: '10mg',
    maker: 'Torrent',
    sub: 'Antiemetics',
    generics: ['Domperidone'],
    schedule: 'H',
    pack: ['Strip', 10, 'Tablets'],
    type: 'Tablet',
    mrp: 36,
    reorder: 20,
    rack: 'L1-02',
  },
  {
    brand: 'Zentel',
    strength: '400mg',
    maker: 'GSK',
    sub: 'Anthelmintics',
    generics: ['Albendazole'],
    schedule: 'OTC',
    pack: ['Strip', 6, 'Tablets'],
    type: 'Tablet',
    mrp: 24,
    reorder: 10,
    rack: 'L1-03',
  },
  {
    brand: 'Electral',
    strength: '21.8g',
    maker: "Dr. Reddy's",
    sub: 'Oral Rehydration',
    generics: ['Oral Rehydration Salts'],
    schedule: 'OTC',
    pack: ['Sachet', 1, 'Units'],
    type: 'Sachet',
    mrp: 22,
    reorder: 50,
    rack: 'L2-01',
  },
];

const SUPPLIERS = [
  {
    name: MARKER_SUPPLIER,
    gstin: '27AAACL1122M1Z8',
    dl: 'MH-PUN-20B-30411',
    contact: 'Vikas Shinde',
    phone: '9822055501',
    city: 'Pune, Maharashtra',
    term: 'Net 30',
  },
  {
    name: 'Shree Ganesh Medical Agency',
    gstin: '27AAGFS3344N1Z1',
    dl: 'MH-PUN-21B-30988',
    contact: 'Ganesh Pawar',
    phone: '9822055502',
    city: 'Hadapsar, Pune, Maharashtra',
    term: 'Net 15',
  },
  {
    name: 'Wellcare Pharma Distributors',
    gstin: '27AABCW5566P1Z4',
    dl: 'MH-MUM-20B-77120',
    contact: 'Farhan Shaikh',
    phone: '9930055503',
    city: 'Andheri East, Mumbai, Maharashtra',
    term: 'Net 45',
  },
  {
    name: 'Deccan Drug House',
    gstin: '27AAEFD7788Q1Z6',
    dl: 'MH-PUN-21B-31502',
    contact: 'Prakash Jadhav',
    phone: '9765055504',
    city: 'Shivajinagar, Pune, Maharashtra',
    term: 'Net 30',
  },
  {
    name: 'Karnataka Medisales',
    gstin: '29AAHCK9900R1Z3',
    dl: 'KA-BLR-20B-11934',
    contact: 'Suresh Gowda',
    phone: '9845055505',
    city: 'Bengaluru, Karnataka',
    term: 'Advance',
  },
];

const CUSTOMERS: {
  name: string;
  phone: string;
  area: string;
  type: string;
  limit?: number;
  gstin?: string;
}[] = [
  {
    name: 'Sunita Patil',
    phone: '9890011201',
    area: 'Aundh, Pune',
    type: 'Registered',
  },
  {
    name: 'Ajay Deshmukh',
    phone: '9890011202',
    area: 'Baner, Pune',
    type: 'Registered',
  },
  {
    name: 'Fatima Sayyed',
    phone: '9890011203',
    area: 'Camp, Pune',
    type: 'Registered',
  },
  {
    name: 'Rohit Bhosale',
    phone: '9890011204',
    area: 'Kothrud, Pune',
    type: 'Registered',
  },
  {
    name: 'Neha Kapoor',
    phone: '9890011205',
    area: 'Viman Nagar, Pune',
    type: 'Registered',
  },
  {
    name: 'Suresh Iyer',
    phone: '9890011206',
    area: 'Wakad, Pune',
    type: 'Registered',
  },
  {
    name: 'Pooja Chavan',
    phone: '9890011207',
    area: 'Hinjewadi, Pune',
    type: 'Registered',
  },
  {
    name: 'Manoj Kale',
    phone: '9890011208',
    area: 'Pimple Saudagar, Pune',
    type: 'Registered',
  },
  {
    name: 'Lakshmi Rao',
    phone: '9890011209',
    area: 'Kharadi, Pune',
    type: 'Registered',
  },
  {
    name: 'Imran Khan',
    phone: '9890011210',
    area: 'Kondhwa, Pune',
    type: 'Registered',
  },
  {
    name: 'Deepa Joshi',
    phone: '9890011211',
    area: 'Sinhagad Road, Pune',
    type: 'Registered',
  },
  {
    name: 'Arjun Mehta',
    phone: '9890011212',
    area: 'Koregaon Park, Pune',
    type: 'Registered',
  },
  {
    name: 'Kavita More',
    phone: '9890011213',
    area: 'Warje, Pune',
    type: 'Walk-in',
  },
  {
    name: 'Sanjay Gupta',
    phone: '9890011214',
    area: 'Hadapsar, Pune',
    type: 'Walk-in',
  },
  {
    name: 'Asha Kulkarni',
    phone: '9890011215',
    area: 'Erandwane, Pune',
    type: 'Walk-in',
  },
  {
    name: 'Green Valley Nursing Home',
    phone: '9890011216',
    area: 'Bavdhan, Pune',
    type: 'Credit',
    limit: 75000,
    gstin: '27AAFCG1212H1Z9',
  },
  {
    name: 'Sai Krupa Old Age Home',
    phone: '9890011217',
    area: 'Pashan, Pune',
    type: 'Credit',
    limit: 30000,
  },
  {
    name: 'Lotus Physiotherapy Centre',
    phone: '9890011218',
    area: 'Model Colony, Pune',
    type: 'Credit',
    limit: 20000,
  },
];

const DOCTORS = [
  {
    name: 'Dr. Sameer Kulkarni',
    reg: 'MMC-2011-04512',
    spec: 'General Physician',
    qual: 'MBBS',
    clinic: 'Kulkarni Clinic',
    phone: '9823044401',
  },
  {
    name: 'Dr. Rekha Shah',
    reg: 'MMC-2008-03377',
    spec: 'Gynaecology',
    qual: 'MBBS, MS',
    clinic: 'Shah Maternity Home',
    phone: '9823044402',
  },
  {
    name: 'Dr. Vivek Agarwal',
    reg: 'MMC-2014-06190',
    spec: 'Cardiology',
    qual: 'MBBS, MD, DM',
    clinic: 'Heartline Hospital',
    phone: '9823044403',
  },
  {
    name: 'Dr. Nisha Pillai',
    reg: 'MMC-2016-07745',
    spec: 'Dermatology',
    qual: 'MBBS, DDVL',
    clinic: 'Skin First Clinic',
    phone: '9823044404',
  },
  {
    name: 'Dr. Harish Rane',
    reg: 'MMC-2005-02208',
    spec: 'Orthopaedics',
    qual: 'MBBS, MS (Ortho)',
    clinic: 'Rane Bone & Joint Centre',
    phone: '9823044405',
  },
  {
    name: 'Dr. Zoya Mirza',
    reg: 'MMC-2018-09031',
    spec: 'ENT',
    qual: 'MBBS, DLO',
    clinic: 'City ENT Care',
    phone: '9823044406',
  },
];

const STAFF = [
  {
    name: 'Prasad Gokhale',
    id: 'EMP-0101',
    phone: '9800022201',
    gender: 'Male',
    dob: '1988-02-11',
    join: '2022-07-01',
    pan: 'AKLPG4521D',
    aadhaar: '284512369874',
    state: 'Maharashtra',
    city: 'Pune',
    pin: '411004',
  },
  {
    name: 'Swati Naik',
    id: 'EMP-0102',
    phone: '9800022202',
    gender: 'Female',
    dob: '1995-09-23',
    join: '2023-03-15',
    pan: 'BQNPN7812F',
    aadhaar: '396587412563',
    state: 'Maharashtra',
    city: 'Pune',
    pin: '411038',
  },
  {
    name: 'Ramesh Yadav',
    id: 'EMP-0103',
    phone: '9800022203',
    gender: 'Male',
    dob: '1990-12-05',
    join: '2021-11-20',
    state: 'Uttar Pradesh',
    city: 'Lucknow',
    pin: '226001',
  },
  {
    name: 'Anjali Menon',
    id: 'EMP-0104',
    phone: '9800022204',
    gender: 'Female',
    dob: '1998-04-17',
    join: '2025-06-01',
    state: 'Kerala',
    city: 'Kochi',
    pin: '682001',
  },
  {
    name: 'Tushar Wagh',
    id: 'EMP-0105',
    phone: '9800022205',
    gender: 'Male',
    dob: '1993-08-30',
    join: '2024-01-10',
    state: 'Maharashtra',
    city: 'Nashik',
    pin: '422001',
  },
];

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const prisma = app.get(PrismaService);
    if (await prisma.supplier.findFirst({ where: { name: MARKER_SUPPLIER } })) {
      console.log('Bulk data is already in this database; nothing added.');
      return;
    }
    if ((await prisma.packUnit.count()) === 0) {
      throw new Error('Run `npm run db:seed` first.');
    }

    // ── categories ─────────────────────────────────────
    const categories = app.get(CategoryService);
    for (const group of NEW_CATEGORIES) {
      let parent = await prisma.category.findFirst({
        where: { name: group.parent, parentId: null },
      });
      if (!parent) {
        const made = await categories.create({
          name: group.parent,
          status: 'Active',
        });
        parent = await prisma.category.findUniqueOrThrow({
          where: { id: made.id },
        });
      }
      for (const [name, gst] of group.children) {
        const exists = await prisma.category.findFirst({
          where: { name, parentId: parent.id },
        });
        if (exists) continue;
        await categories.create({
          name,
          parentId: parent.id,
          gstRate: gst,
          // GST must already apply on the back-dated purchases and bills
          gstEffectiveFrom: '2025-04-01',
          status: 'Active',
        });
      }
    }

    const subCat = async (name: string): Promise<number> => {
      const c = await prisma.category.findFirst({
        where: { name, parentId: { not: null } },
      });
      if (!c) throw new Error(`Sub-category ${name} not found`);
      return c.id;
    };
    const packId = async ([packType, quantity, baseUnit]: [
      string,
      number,
      string,
    ]): Promise<number> => {
      const p = await prisma.packUnit.findFirst({
        where: { packType, quantity, baseUnit },
      });
      if (!p)
        throw new Error(`Pack ${packType} ${quantity} ${baseUnit} not found`);
      return p.id;
    };
    const comps = async (names: string[]): Promise<number[]> => {
      const rows = await prisma.composition.findMany({
        where: { nameKey: { in: names.map((n) => n.toLowerCase()) } },
      });
      return names.map((n) => {
        const c = rows.find((r) => r.nameKey === n.toLowerCase());
        if (!c) throw new Error(`Generic name ${n} not found`);
        return c.id;
      });
    };

    // ── medicines ──────────────────────────────────────
    const medicineService = app.get(MedicineService);
    const meds: (MedicineSeed & { id: number; packUnitId: number })[] = [];
    for (const [i, m] of MEDICINES.entries()) {
      const packUnitId = await packId(m.pack);
      const created = await medicineService.create({
        brandName: m.brand,
        strength: m.strength || undefined,
        manufacturer: m.maker,
        subCategoryId: await subCat(m.sub),
        compositionIds: await comps(m.generics),
        scheduleType: m.schedule,
        prescriptionRequired: m.schedule !== 'OTC',
        reorderLevel: m.reorder,
        rackLocation: m.rack,
        mrp: m.mrp,
        status: 'Active',
        packs: [
          {
            packUnitId,
            medicineType: m.type,
            barcode: `89056780${String(i + 1).padStart(5, '0')}`,
            hsnCode: '30049099',
          },
        ],
      });
      meds.push({ ...m, id: created.id, packUnitId });
    }

    // ── parties ────────────────────────────────────────
    const supplierService = app.get(SupplierService);
    const suppliers: SupplierView[] = [];
    for (const s of SUPPLIERS) {
      suppliers.push(
        await supplierService.create({
          name: s.name,
          gstin: s.gstin,
          drugLicenseNo: s.dl,
          contactPerson: s.contact,
          phone: s.phone,
          email: `orders@${s.name.toLowerCase().replace(/[^a-z]+/g, '')}.example`,
          address: s.city,
          paymentTerm: s.term,
          status: 'Active',
        }),
      );
    }

    const customerService = app.get(CustomerService);
    const registered: number[] = [];
    const credit: number[] = [];
    for (const c of CUSTOMERS) {
      const made = await customerService.create({
        name: c.name,
        phone: c.phone,
        address: c.area,
        gstin: c.gstin,
        customerType: c.type,
        creditLimit: c.limit ?? 0,
        status: 'Active',
      });
      (c.type === 'Credit' ? credit : registered).push(made.id);
    }

    const doctorService = app.get(DoctorService);
    const doctors: number[] = [];
    for (const d of DOCTORS) {
      const made = await doctorService.create({
        name: d.name,
        registrationNo: d.reg,
        specialization: d.spec,
        qualification: d.qual,
        clinic: d.clinic,
        phone: d.phone,
        address: 'Pune, Maharashtra',
        status: 'Active',
      });
      doctors.push(made.id);
    }

    const staffService = app.get(StaffService);
    for (const s of STAFF) {
      await staffService.create({
        name: s.name,
        employeeId: s.id,
        phone: s.phone,
        joiningDate: s.join,
        gender: s.gender,
        dateOfBirth: s.dob,
        permanentAddress: {
          houseStreet: `${int(1, 120)} Main Road`,
          city: s.city,
          district: s.city,
          state: s.state,
          pincode: s.pin,
        },
        sameAsPermanent: true,
        pan: s.pan,
        aadhaar: s.aadhaar,
        status: 'Active',
      });
    }

    // ── purchasing: one order + receipt per supplier, three rounds ───
    const orders = app.get(PurchaseOrderService);
    const stockIns = app.get(StockInService);
    const rate = (m: MedicineSeed): number =>
      round2(m.mrp * (0.62 + rand() * 0.1));
    let invoiceSeq = 1000;
    let batchSeq = 100;
    let paidTotal = 0;

    /** Medicines (with their stock profile) bought in a round. */
    const receive = async (
      supplierIndex: number,
      items: (typeof meds)[number][],
      received: number,
      opts: { qty: [number, number]; viaOrder: boolean; payShare: number },
    ): Promise<void> => {
      const supplier = suppliers[supplierIndex];
      const lines = items.map((m) => ({
        m,
        qty: int(...opts.qty),
        rate: rate(m),
      }));
      let purchaseOrderId: number | undefined;
      if (opts.viaOrder) {
        const po = await orders.create({
          supplierId: supplier.id,
          orderDate: day(received - 4),
          expectedDate: day(received),
          items: lines.map((l) => ({
            medicineId: l.m.id,
            packUnitId: l.m.packUnitId,
            qty: l.qty,
            rate: l.rate,
          })),
        });
        await orders.approve(po.id);
        purchaseOrderId = po.id;
      }
      const grn = await stockIns.create({
        supplierId: supplier.id,
        purchaseOrderId,
        invoiceNo: `${supplier.name.slice(0, 3).toUpperCase()}/${++invoiceSeq}`,
        invoiceDate: day(received - 1),
        receivedDate: day(received),
        lines: lines.map((l) => {
          const expiry =
            l.m.stock === 'expired'
              ? day(-5)
              : l.m.stock === 'near-expiry'
                ? day(40)
                : day(int(240, 720));
          return {
            medicineId: l.m.id,
            packUnitId: l.m.packUnitId,
            purchaseRate: l.rate,
            ...(rand() < 0.3
              ? { discountType: 'Percent', discountValue: int(2, 8) }
              : {}),
            batches: [
              {
                batchNo: `${l.m.brand
                  .replace(/[^A-Za-z]/g, '')
                  .slice(0, 2)
                  .toUpperCase()}${++batchSeq}`,
                mfgDate: day(received - int(60, 200)),
                expiryDate: expiry,
                mrp: l.m.mrp,
                receivedQty: l.qty,
                freeQty: rand() < 0.2 ? int(1, 5) : undefined,
              },
            ],
          };
        }),
      });
      const posted = await stockIns.post(grn.id);
      if (opts.payShare > 0) {
        const amount = round2(posted.invoiceTotal * opts.payShare);
        await supplierService.recordPayment(supplier.id, {
          date: day(Math.min(received + int(3, 20), 0)),
          amount,
          paymentMode: pick(['Bank Transfer', 'UPI', 'Cheque']),
          reference: `PAY-${int(10000, 99999)}`,
        });
        paidTotal += amount;
      }
    };

    // round 1 (~100 days ago): everything; 'out' and 'low' items arrive in small lots
    const byStock = (m: (typeof meds)[number]): [number, number] =>
      m.stock === 'out' ? [2, 3] : m.stock === 'low' ? [4, 6] : [40, 110];
    for (let s = 0; s < suppliers.length; s++) {
      const share = meds.filter((_, i) => i % suppliers.length === s);
      for (const group of [
        share.filter((m) => !m.stock),
        share.filter((m) => m.stock),
      ]) {
        if (group.length === 0) continue;
        const qty = byStock(group[0]);
        await receive(s, group, -100 + s, { qty, viaOrder: true, payShare: 1 });
      }
    }
    // round 2 (~45 days ago): restock the fast movers, part-paid
    const fast = meds.filter((m) => !m.stock && m.reorder >= 25);
    for (let s = 0; s < suppliers.length; s++) {
      const group = fast.filter((_, i) => i % suppliers.length === s);
      if (group.length)
        await receive(s, group, -45 + s, {
          qty: [30, 80],
          viaOrder: s % 2 === 0,
          payShare: 0.5,
        });
    }
    // round 3 (last week): a few items, unpaid
    for (let s = 0; s < 3; s++) {
      const group = meds.filter((m) => !m.stock).filter((_, i) => i % 7 === s);
      if (group.length)
        await receive(s, group, -7 + s, {
          qty: [20, 50],
          viaOrder: false,
          payShare: 0,
        });
    }

    // open orders: one approved and waiting, one draft, one cancelled
    const openItems = (from: number) =>
      meds.slice(from, from + 3).map((m) => ({
        medicineId: m.id,
        packUnitId: m.packUnitId,
        qty: int(20, 60),
        rate: rate(m),
      }));
    const waiting = await orders.create({
      supplierId: suppliers[0].id,
      orderDate: day(-2),
      expectedDate: day(4),
      items: openItems(0),
    });
    await orders.approve(waiting.id);
    await orders.create({
      supplierId: suppliers[1].id,
      orderDate: day(0),
      expectedDate: day(7),
      remarks: 'Monthly order draft',
      items: openItems(5),
    });
    const dropped = await orders.create({
      supplierId: suppliers[2].id,
      orderDate: day(-20),
      expectedDate: day(-14),
      items: openItems(10),
    });
    await orders.approve(dropped.id);
    await orders.cancel(dropped.id);

    // ── sales over the last 90 days ────────────────────
    const sales = app.get(SalesService);
    const sellable = meds.filter(
      (m) => m.stock !== 'out' && m.stock !== 'expired',
    );
    const billDays = Array.from({ length: 150 }, () => -int(0, 88)).sort(
      (a, b) => a - b,
    );
    let bills = 0;
    let skipped = 0;
    const billIds: number[] = [];
    for (const offset of billDays) {
      const items: { batchId: number; qty: number; discountPct?: number }[] =
        [];
      const chosen = new Set<number>();
      let needsRx = false;
      for (let n = int(1, 4); n > 0; n--) {
        const m = pick(sellable);
        if (chosen.has(m.id)) continue;
        const batch = (await sales.sellableBatches(m.id)).find(
          (b) => b.availableQty >= 1,
        );
        if (!batch) continue;
        chosen.add(m.id);
        needsRx ||= m.schedule !== 'OTC';
        items.push({
          batchId: batch.batchId,
          // qty is loose units: some loose tablets, mostly whole strips
          qty: Math.min(
            batch.unitsPerPack > 1 && rand() < 0.4
              ? int(1, batch.unitsPerPack)
              : int(1, 3) * batch.unitsPerPack,
            batch.availableQty,
          ),
          discountPct: rand() < 0.15 ? pick([5, 10]) : undefined,
        });
      }
      if (items.length === 0) {
        skipped++;
        continue;
      }
      const roll = rand();
      const customerId =
        roll < 0.12 && credit.length
          ? pick(credit)
          : roll < 0.55
            ? pick(registered)
            : undefined;
      const isCredit = customerId !== undefined && credit.includes(customerId);
      const rx = needsRx || (isCredit && rand() < 0.5);
      try {
        const bill = await sales.create({
          status: isCredit ? 'Credit' : 'Paid',
          invoiceDate: day(offset),
          customerId,
          customerName: customerId ? undefined : 'Walk-in Customer',
          doctorId: rx ? pick(doctors) : undefined,
          prescriptionNo: rx ? `RX-${int(10000, 99999)}` : undefined,
          paymentMode: isCredit
            ? 'Credit'
            : pick(['Cash', 'Cash', 'UPI', 'UPI', 'Card']),
          billDiscount: rand() < 0.1 ? int(5, 20) : undefined,
          items,
        });
        bills++;
        billIds.push(bill.id);
      } catch (error) {
        // e.g. a credit limit reached: keep going with the next bill
        skipped++;
        if (!(error instanceof Error)) throw error;
      }
    }

    // two cancelled bills and two left on hold
    for (const id of billIds.slice(-12, -10)) {
      await sales.cancel(id, 'Customer returned the medicines unopened');
    }
    for (let h = 0; h < 2; h++) {
      const m = pick(sellable.filter((x) => x.schedule === 'OTC'));
      const [batch] = await sales.sellableBatches(m.id);
      if (batch) {
        await sales.create({
          status: 'Held',
          paymentMode: 'Cash',
          customerId: pick(registered),
          items: [{ batchId: batch.batchId, qty: 1 }],
        });
      }
    }

    // credit customers pay part of what they owe
    for (const id of credit) {
      const owed = await customerService.outstanding(id);
      if (owed > 100) {
        await customerService.recordPayment(id, {
          date: day(-int(1, 10)),
          amount: round2(owed * 0.4),
          paymentMode: pick(['Bank Transfer', 'UPI', 'Cheque']),
          reference: `RCPT-${int(1000, 9999)}`,
        });
      }
    }

    const alerts = await app.get(NotificationService).scan();
    const [medicineCount, batchCount, billCount, supplierCount, customerCount] =
      await Promise.all([
        prisma.medicine.count(),
        prisma.batch.count(),
        prisma.salesInvoice.count(),
        prisma.supplier.count(),
        prisma.customer.count(),
      ]);
    console.log(
      `Bulk data added: ${MEDICINES.length} medicines, ${SUPPLIERS.length} suppliers, ` +
        `${CUSTOMERS.length} customers, ${DOCTORS.length} doctors, ${STAFF.length} staff, ` +
        `${bills} bills (${skipped} skipped), supplier payments ₹${round2(paidTotal)}, ${alerts.created} alerts.\n` +
        `Totals now: ${medicineCount} medicines, ${batchCount} batches, ${billCount} bills, ` +
        `${supplierCount} suppliers, ${customerCount} customers.`,
    );
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
