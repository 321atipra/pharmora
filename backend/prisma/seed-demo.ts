/**
 * Demo data for trying the app: suppliers, customers, doctors, staff,
 * medicines, purchase orders, posted stock-ins (stock + supplier ledger),
 * bills and alerts.
 *
 * Everything goes through the real services, so stock, ledgers, numbering
 * and GST follow the same rules as the API. Run `npm run db:seed` first
 * (admin user, categories, pack sizes, generic names).
 *
 *   npm run db:seed:demo
 *
 * It refuses to run when the database already has suppliers, so it never
 * mixes demo rows into real data.
 */
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { CustomerService } from '../src/customer/customer.service';
import { DoctorService } from '../src/doctor/doctor.service';
import { MedicineService } from '../src/medicine/medicine.service';
import { NotificationService } from '../src/notification/notification.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { PurchaseOrderService } from '../src/purchase-order/purchase-order.service';
import { SalesService } from '../src/sales/sales.service';
import { StaffService } from '../src/staff/staff.service';
import { StockInService } from '../src/stock-in/stock-in.service';
import { SupplierService } from '../src/supplier/supplier.service';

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

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const prisma = app.get(PrismaService);
    if ((await prisma.supplier.count()) > 0) {
      console.log('Suppliers already exist; demo data not added.');
      return;
    }
    if ((await prisma.packUnit.count()) === 0) {
      throw new Error('Run `npm run db:seed` first.');
    }

    // lookups for the reference data loaded by seed.ts
    const subCat = async (name: string): Promise<number> => {
      const c = await prisma.category.findFirst({
        where: { name, parentId: { not: null } },
      });
      if (!c) throw new Error(`Sub-category ${name} not found`);
      return c.id;
    };
    const pack = async (
      packType: string,
      quantity: number,
      baseUnit: string,
    ): Promise<number> => {
      const p = await prisma.packUnit.findFirst({
        where: { packType, quantity, baseUnit },
      });
      if (!p)
        throw new Error(`Pack ${packType} ${quantity} ${baseUnit} not found`);
      return p.id;
    };
    const comps = async (...names: string[]): Promise<number[]> => {
      const rows = await prisma.composition.findMany({
        where: { nameKey: { in: names.map((n) => n.toLowerCase()) } },
      });
      return names.map((n) => {
        const c = rows.find((r) => r.nameKey === n.toLowerCase());
        if (!c) throw new Error(`Generic name ${n} not found`);
        return c.id;
      });
    };

    // ── parties ────────────────────────────────────────
    const suppliers = app.get(SupplierService);
    const medplus = await suppliers.create({
      name: 'MedPlus Distributors',
      gstin: '27AABCM1234D1Z5',
      drugLicenseNo: 'MH-PUN-20B-11872',
      contactPerson: 'Rahul Kulkarni',
      phone: '9822012345',
      email: 'orders@medplusdist.example',
      address: '14 Market Yard, Pune, Maharashtra',
      paymentTerm: 'Net 30',
      status: 'Active',
    });
    const apex = await suppliers.create({
      name: 'Apex Pharma Agencies',
      gstin: '27AAFCA5678K1Z2',
      drugLicenseNo: 'MH-MUM-21B-55301',
      contactPerson: 'Sneha Patil',
      phone: '9930045678',
      email: 'sales@apexpharma.example',
      address: 'Bhiwandi Warehouse Complex, Thane, Maharashtra',
      paymentTerm: 'Net 15',
      status: 'Active',
    });
    await suppliers.create({
      name: 'Sunrise Healthcare',
      phone: '9765098765',
      address: 'Nagpur, Maharashtra',
      paymentTerm: 'COD',
      status: 'Inactive',
    });

    const customers = app.get(CustomerService);
    const ravi = await customers.create({
      name: 'Ravi Sharma',
      phone: '9876543210',
      address: 'Kothrud, Pune',
      customerType: 'Registered',
      creditLimit: 0,
      status: 'Active',
    });
    await customers.create({
      name: 'Anita Desai',
      phone: '9898012345',
      customerType: 'Walk-in',
      creditLimit: 0,
      status: 'Active',
    });
    const clinic = await customers.create({
      name: 'Shree Sai Clinic',
      phone: '9822198765',
      address: 'Baner Road, Pune',
      gstin: '27AACCS4455G1Z2',
      customerType: 'Credit',
      creditLimit: 50000,
      status: 'Active',
    });

    const doctors = app.get(DoctorService);
    const menon = await doctors.create({
      name: 'Dr. A. Menon',
      registrationNo: 'KMC-45821',
      specialization: 'General Physician',
      qualification: 'MBBS, MD',
      clinic: 'Menon Clinic',
      phone: '9845098765',
      email: 'menon.clinic@example.com',
      address: '22 MG Road, Bengaluru, Karnataka',
      status: 'Active',
    });
    await doctors.create({
      name: 'Dr. Priya Nair',
      registrationNo: 'DMC-78213',
      specialization: 'Paediatrics',
      qualification: 'MBBS, DCH',
      clinic: 'City Children Hospital',
      phone: '9811076543',
      status: 'Active',
    });

    const staff = app.get(StaffService);
    const address = {
      houseStreet: '12 Laxmi Nagar',
      city: 'Pune',
      district: 'Pune',
      state: 'Maharashtra',
      pincode: '411038',
    };
    await staff.create({
      name: 'Kiran Joshi',
      employeeId: 'EMP-0001',
      phone: '9800011122',
      email: 'kiran.joshi@example.com',
      joiningDate: '2024-04-01',
      gender: 'Male',
      dateOfBirth: '1992-06-14',
      permanentAddress: address,
      sameAsPermanent: true,
      pan: 'ABCPJ1234K',
      status: 'Active',
    });
    await staff.create({
      name: 'Meera Kulkarni',
      employeeId: 'EMP-0002',
      phone: '9800033344',
      joiningDate: '2025-01-15',
      gender: 'Female',
      permanentAddress: { ...address, houseStreet: '5 Shivaji Park' },
      sameAsPermanent: true,
      status: 'Active',
    });

    // ── medicines ──────────────────────────────────────
    const medicines = app.get(MedicineService);
    const strip15 = await pack('Strip', 15, 'Tablets');
    const strip10 = await pack('Strip', 10, 'Tablets');
    const cap10 = await pack('Strip', 10, 'Capsules');
    const strip6 = await pack('Strip', 6, 'Tablets');
    const strip20 = await pack('Strip', 20, 'Tablets');
    const vial = await pack('Vial', 10, 'ml');
    const box4 = await pack('Box', 4, 'Units');

    const med = async (m: {
      brandName: string;
      strength: string;
      manufacturer: string;
      sub: string;
      generics: string[];
      schedule: 'OTC' | 'H' | 'H1' | 'X';
      reorder: number;
      rack: string;
      mrp: number;
      packUnitId: number;
      type: string;
      barcode: string;
    }) =>
      medicines.create({
        brandName: m.brandName,
        strength: m.strength,
        manufacturer: m.manufacturer,
        subCategoryId: await subCat(m.sub),
        compositionIds: await comps(...m.generics),
        scheduleType: m.schedule,
        prescriptionRequired: m.schedule !== 'OTC',
        reorderLevel: m.reorder,
        rackLocation: m.rack,
        mrp: m.mrp,
        status: 'Active',
        packs: [
          {
            packUnitId: m.packUnitId,
            medicineType: m.type,
            barcode: m.barcode,
            hsnCode: '30049099',
          },
        ],
      });

    const dolo = await med({
      brandName: 'Dolo',
      strength: '650mg',
      manufacturer: 'Micro Labs',
      sub: 'Antipyretics',
      generics: ['Paracetamol'],
      schedule: 'OTC',
      reorder: 40,
      rack: 'A1-03',
      mrp: 32.5,
      packUnitId: strip15,
      type: 'Tablet',
      barcode: '8901234500011',
    });
    const brufen = await med({
      brandName: 'Brufen',
      strength: '400mg',
      manufacturer: 'Abbott',
      sub: 'NSAIDs',
      generics: ['Ibuprofen'],
      schedule: 'OTC',
      reorder: 30,
      rack: 'A1-05',
      mrp: 18.0,
      packUnitId: strip10,
      type: 'Tablet',
      barcode: '8901234500028',
    });
    const mox = await med({
      brandName: 'Mox',
      strength: '500mg',
      manufacturer: 'Sun Pharma',
      sub: 'Penicillins',
      generics: ['Amoxicillin'],
      schedule: 'H',
      reorder: 30,
      rack: 'B2-11',
      mrp: 68.0,
      packUnitId: cap10,
      type: 'Capsule',
      barcode: '8901234500035',
    });
    const azithral = await med({
      brandName: 'Azithral',
      strength: '250mg',
      manufacturer: 'Alembic',
      sub: 'Macrolides',
      generics: ['Azithromycin'],
      schedule: 'H1',
      reorder: 20,
      rack: 'B3-04',
      mrp: 118.5,
      packUnitId: strip6,
      type: 'Tablet',
      barcode: '8901234500042',
    });
    const pan = await med({
      brandName: 'Pan',
      strength: '40mg',
      manufacturer: 'Alkem',
      sub: 'Proton Pump Inhibitors',
      generics: ['Pantoprazole'],
      schedule: 'H',
      reorder: 30,
      rack: 'C1-07',
      mrp: 96.0,
      packUnitId: strip15,
      type: 'Tablet',
      barcode: '8901234500059',
    });
    const glycomet = await med({
      brandName: 'Glycomet',
      strength: '500mg',
      manufacturer: 'USV',
      sub: 'Biguanides',
      generics: ['Metformin'],
      schedule: 'H',
      reorder: 50,
      rack: 'D1-02',
      mrp: 24.5,
      packUnitId: strip20,
      type: 'Tablet',
      barcode: '8901234500066',
    });
    const lantus = await med({
      brandName: 'Lantus',
      strength: '100IU/ml',
      manufacturer: 'Sanofi',
      sub: 'Insulins',
      generics: ['Insulin Glargine'],
      schedule: 'H1',
      reorder: 5,
      rack: 'F1-01',
      mrp: 852.0,
      packUnitId: vial,
      type: 'Injection',
      barcode: '8901234500073',
    });
    const uprise = await med({
      brandName: 'Uprise D3',
      strength: '60000IU',
      manufacturer: 'Alkem',
      sub: 'Fat Soluble',
      generics: ['Cholecalciferol (Vitamin D3)'],
      schedule: 'OTC',
      reorder: 10,
      rack: 'E2-05',
      mrp: 132.0,
      packUnitId: box4,
      type: 'Capsule',
      barcode: '8901234500080',
    });
    await med({
      brandName: 'Alprax',
      strength: '0.5mg',
      manufacturer: 'Torrent',
      sub: 'Benzodiazepines',
      generics: ['Alprazolam'],
      schedule: 'X',
      reorder: 10,
      rack: 'G1-01',
      mrp: 54.0,
      packUnitId: strip15,
      type: 'Tablet',
      barcode: '8901234500097',
    });

    // ── purchasing ─────────────────────────────────────
    const orders = app.get(PurchaseOrderService);
    const po1 = await orders.create({
      supplierId: medplus.id,
      orderDate: day(-30),
      expectedDate: day(-25),
      remarks: 'Monthly fast movers',
      items: [
        { medicineId: dolo.id, packUnitId: strip15, qty: 100, rate: 22 },
        { medicineId: pan.id, packUnitId: strip15, qty: 60, rate: 65 },
        { medicineId: mox.id, packUnitId: cap10, qty: 50, rate: 45 },
      ],
    });
    await orders.approve(po1.id);
    await orders.create({
      supplierId: apex.id,
      orderDate: day(-1),
      expectedDate: day(5),
      items: [
        { medicineId: lantus.id, packUnitId: vial, qty: 10, rate: 640 },
        { medicineId: uprise.id, packUnitId: box4, qty: 20, rate: 90 },
      ],
    });

    const stockIns = app.get(StockInService);
    // receipt against the approved PO, part-paid
    const grn1 = await stockIns.create({
      supplierId: medplus.id,
      purchaseOrderId: po1.id,
      invoiceNo: 'MPD/26/4411',
      invoiceDate: day(-24),
      receivedDate: day(-23),
      paymentMode: 'UPI',
      amountPaid: 5000,
      paymentDate: day(-23),
      paymentRef: 'UPI-778120',
      dueDate: day(7),
      lines: [
        {
          medicineId: dolo.id,
          packUnitId: strip15,
          purchaseRate: 22,
          discountType: 'Percent',
          discountValue: 5,
          batches: [
            {
              batchNo: 'DL2409',
              mfgDate: day(-200),
              expiryDate: day(500),
              mrp: 32.5,
              sellingPrice: 32.5,
              receivedQty: 100,
              freeQty: 10,
            },
          ],
        },
        {
          medicineId: pan.id,
          packUnitId: strip15,
          purchaseRate: 65,
          batches: [
            {
              batchNo: 'PN2411',
              mfgDate: day(-120),
              expiryDate: day(620),
              mrp: 96,
              receivedQty: 60,
            },
          ],
        },
        {
          medicineId: mox.id,
          packUnitId: cap10,
          purchaseRate: 45,
          batches: [
            {
              batchNo: 'MX2402',
              mfgDate: day(-400),
              // near expiry, so the alert screen has something to show
              expiryDate: day(60),
              mrp: 68,
              receivedQty: 30,
            },
            {
              batchNo: 'MX2410',
              mfgDate: day(-90),
              expiryDate: day(640),
              mrp: 68,
              receivedQty: 20,
              rejectedQty: 2,
            },
          ],
        },
      ],
    });
    await stockIns.post(grn1.id);

    const grn2 = await stockIns.create({
      supplierId: apex.id,
      invoiceNo: 'APX-90213',
      invoiceDate: day(-10),
      receivedDate: day(-10),
      additionalCharges: 150,
      dueDate: day(5),
      lines: [
        {
          medicineId: azithral.id,
          packUnitId: strip6,
          purchaseRate: 82,
          batches: [
            {
              batchNo: 'AZ2408',
              expiryDate: day(420),
              mrp: 118.5,
              receivedQty: 25,
            },
          ],
        },
        {
          medicineId: glycomet.id,
          packUnitId: strip20,
          purchaseRate: 16,
          discountType: 'Amount',
          discountValue: 50,
          batches: [
            {
              batchNo: 'GM2412',
              expiryDate: day(700),
              mrp: 24.5,
              receivedQty: 40,
            },
          ],
        },
        {
          medicineId: brufen.id,
          packUnitId: strip10,
          purchaseRate: 11,
          batches: [
            {
              batchNo: 'BR2405',
              expiryDate: day(300),
              mrp: 18,
              receivedQty: 20,
            },
          ],
        },
      ],
    });
    await stockIns.post(grn2.id);

    // a draft receipt waiting to be checked
    await stockIns.create({
      supplierId: apex.id,
      invoiceNo: 'APX-90388',
      invoiceDate: day(0),
      receivedDate: day(0),
      lines: [
        {
          medicineId: uprise.id,
          packUnitId: box4,
          purchaseRate: 90,
          batches: [
            {
              batchNo: 'UD2411',
              expiryDate: day(540),
              mrp: 132,
              receivedQty: 12,
            },
          ],
        },
      ],
    });

    await suppliers.recordPayment(medplus.id, {
      date: day(-5),
      amount: 4000,
      paymentMode: 'Bank Transfer',
      reference: 'NEFT-55120',
    });

    // ── sales ──────────────────────────────────────────
    // sale quantities are loose units (tablets, capsules; bottles for ml packs)
    const sales = app.get(SalesService);
    const batchOf = async (medicineId: number): Promise<number> => {
      const [first] = await sales.sellableBatches(medicineId);
      if (!first) throw new Error(`No stock for medicine ${medicineId}`);
      return first.batchId;
    };

    await sales.create({
      status: 'Paid',
      invoiceDate: day(-6),
      paymentMode: 'Cash',
      items: [
        { batchId: await batchOf(dolo.id), qty: 2 },
        { batchId: await batchOf(brufen.id), qty: 1 },
      ],
    });
    await sales.create({
      status: 'Paid',
      invoiceDate: day(-3),
      customerId: ravi.id,
      doctorId: menon.id,
      prescriptionNo: 'RX-88213',
      paymentMode: 'UPI',
      items: [
        { batchId: await batchOf(mox.id), qty: 2, discountPct: 5 },
        { batchId: await batchOf(pan.id), qty: 1 },
      ],
    });
    await sales.create({
      status: 'Credit',
      invoiceDate: day(-2),
      customerId: clinic.id,
      doctorId: menon.id,
      prescriptionNo: 'RX-90011',
      paymentMode: 'Credit',
      paidAmount: 500,
      items: [
        { batchId: await batchOf(azithral.id), qty: 10 },
        { batchId: await batchOf(glycomet.id), qty: 15, discountPct: 10 },
      ],
    });
    await sales.create({
      status: 'Paid',
      paymentMode: 'Card',
      customerName: 'Walk-in Customer',
      billDiscount: 10,
      items: [{ batchId: await batchOf(dolo.id), qty: 5 }],
    });
    // a bill left on hold at the counter
    await sales.create({
      status: 'Held',
      paymentMode: 'Cash',
      customerId: ravi.id,
      items: [{ batchId: await batchOf(pan.id), qty: 2 }],
    });

    await customers.recordPayment(clinic.id, {
      date: day(-1),
      amount: 1000,
      paymentMode: 'Bank Transfer',
      reference: 'NEFT-66201',
    });

    const alerts = await app.get(NotificationService).scan();

    const counts = await Promise.all([
      prisma.supplier.count(),
      prisma.customer.count(),
      prisma.doctor.count(),
      prisma.staff.count(),
      prisma.medicine.count(),
      prisma.batch.count(),
      prisma.salesInvoice.count(),
    ]);
    console.log(
      `Demo data added: ${counts[0]} suppliers, ${counts[1]} customers, ${counts[2]} doctors, ` +
        `${counts[3]} staff, ${counts[4]} medicines, ${counts[5]} batches, ${counts[6]} bills, ` +
        `${alerts.created} alerts.`,
    );
  } finally {
    await app.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
