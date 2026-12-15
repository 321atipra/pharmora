-- CreateEnum
CREATE TYPE "RecordStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ScheduleType" AS ENUM ('OTC', 'H', 'H1', 'X');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(20),
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(20),
    "description" VARCHAR(500),
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "parent_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gst_rates" (
    "id" SERIAL NOT NULL,
    "category_id" INTEGER NOT NULL,
    "rate" INTEGER NOT NULL,
    "effective_from" DATE NOT NULL,

    CONSTRAINT "gst_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pack_units" (
    "id" SERIAL NOT NULL,
    "pack_type" VARCHAR(30) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "base_unit" VARCHAR(30) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pack_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compositions" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "name_key" VARCHAR(100) NOT NULL,
    "used_for" VARCHAR(150),
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compositions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicines" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "brand_name" VARCHAR(150) NOT NULL,
    "strength" VARCHAR(50),
    "manufacturer" VARCHAR(150) NOT NULL,
    "sub_category_id" INTEGER NOT NULL,
    "schedule_type" "ScheduleType" NOT NULL DEFAULT 'OTC',
    "prescription_required" BOOLEAN NOT NULL DEFAULT false,
    "reorder_level" INTEGER NOT NULL DEFAULT 0,
    "rack_location" VARCHAR(50),
    "mrp" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "medicines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicine_compositions" (
    "medicine_id" INTEGER NOT NULL,
    "composition_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "medicine_compositions_pkey" PRIMARY KEY ("medicine_id","composition_id")
);

-- CreateTable
CREATE TABLE "medicine_packs" (
    "id" SERIAL NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "pack_unit_id" INTEGER NOT NULL,
    "medicine_type" VARCHAR(30) NOT NULL,
    "sku" VARCHAR(30) NOT NULL,
    "barcode" VARCHAR(50),
    "hsn_code" VARCHAR(10) NOT NULL,

    CONSTRAINT "medicine_packs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lookup_values" (
    "id" SERIAL NOT NULL,
    "type" VARCHAR(30) NOT NULL,
    "value" VARCHAR(60) NOT NULL,
    "value_key" VARCHAR(60) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lookup_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "store_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "store_name" VARCHAR(150) NOT NULL,
    "drug_license_no" VARCHAR(50) NOT NULL,
    "gstin" VARCHAR(15) NOT NULL,
    "address" VARCHAR(500) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "owner_name" VARCHAR(100),
    "pharmacist_name" VARCHAR(100),
    "pharmacist_reg_no" VARCHAR(50),
    "invoice_prefix" VARCHAR(10) NOT NULL DEFAULT 'INV',
    "near_expiry_days" INTEGER NOT NULL DEFAULT 90,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "store_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_sequences" (
    "key" VARCHAR(30) NOT NULL,
    "last_value" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "document_sequences_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "gstin" VARCHAR(15),
    "drug_license_no" VARCHAR(50),
    "contact_person" VARCHAR(100),
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(150),
    "address" VARCHAR(500),
    "payment_term" VARCHAR(20) NOT NULL DEFAULT 'Net 30',
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_ledger" (
    "id" SERIAL NOT NULL,
    "supplier_id" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "txn_type" VARCHAR(20) NOT NULL,
    "reference_no" VARCHAR(50) NOT NULL,
    "debit" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "address" VARCHAR(500),
    "gstin" VARCHAR(15),
    "customer_type" VARCHAR(20) NOT NULL DEFAULT 'Registered',
    "credit_limit" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "loyalty_points" INTEGER NOT NULL DEFAULT 0,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_payments" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "payment_mode" VARCHAR(20) NOT NULL,
    "reference" VARCHAR(50),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctors" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "registration_no" VARCHAR(50) NOT NULL,
    "specialization" VARCHAR(100),
    "qualification" VARCHAR(100),
    "clinic" VARCHAR(150),
    "phone" VARCHAR(20),
    "email" VARCHAR(150),
    "address" VARCHAR(500),
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "doctors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "employee_id" VARCHAR(30) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(150),
    "joining_date" DATE NOT NULL,
    "gender" VARCHAR(10),
    "date_of_birth" DATE,
    "permanent_address" JSONB,
    "communication_address" JSONB,
    "same_as_permanent" BOOLEAN NOT NULL DEFAULT false,
    "pan" VARCHAR(10),
    "aadhaar" VARCHAR(12),
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" SERIAL NOT NULL,
    "po_number" VARCHAR(30) NOT NULL,
    "supplier_id" INTEGER NOT NULL,
    "order_date" DATE NOT NULL,
    "expected_date" DATE,
    "status" VARCHAR(20) NOT NULL DEFAULT 'Draft',
    "remarks" VARCHAR(500),
    "sub_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gst_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "grand_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_items" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "pack_unit_id" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,
    "rate" DECIMAL(12,2) NOT NULL,
    "gst_rate" INTEGER NOT NULL,
    "line_total" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "purchase_order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_ins" (
    "id" SERIAL NOT NULL,
    "grn_number" VARCHAR(30) NOT NULL,
    "supplier_id" INTEGER NOT NULL,
    "purchase_order_id" INTEGER,
    "invoice_no" VARCHAR(50) NOT NULL,
    "invoice_date" DATE NOT NULL,
    "received_date" DATE NOT NULL,
    "remarks" VARCHAR(500),
    "invoice_discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "additional_charges" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "payment_mode" VARCHAR(20),
    "amount_paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "payment_date" DATE,
    "payment_ref" VARCHAR(50),
    "due_date" DATE,
    "status" VARCHAR(10) NOT NULL DEFAULT 'Draft',
    "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "line_discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "taxable" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gst" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "invoice_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "posted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_in_lines" (
    "id" SERIAL NOT NULL,
    "stock_in_id" INTEGER NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "pack_unit_id" INTEGER NOT NULL,
    "purchase_rate" DECIMAL(12,2) NOT NULL,
    "discount_type" VARCHAR(10) NOT NULL DEFAULT 'Percent',
    "discount_value" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gst_rate" INTEGER NOT NULL,
    "hsn_code" VARCHAR(10) NOT NULL,

    CONSTRAINT "stock_in_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_in_batches" (
    "id" SERIAL NOT NULL,
    "line_id" INTEGER NOT NULL,
    "batch_no" VARCHAR(50) NOT NULL,
    "mfg_date" DATE,
    "expiry_date" DATE NOT NULL,
    "mrp" DECIMAL(12,2) NOT NULL,
    "selling_price" DECIMAL(12,2) NOT NULL,
    "barcode" VARCHAR(50),
    "rack" VARCHAR(50),
    "received_qty" INTEGER NOT NULL,
    "free_qty" INTEGER NOT NULL DEFAULT 0,
    "rejected_qty" INTEGER NOT NULL DEFAULT 0,
    "batch_id" INTEGER,

    CONSTRAINT "stock_in_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batches" (
    "id" SERIAL NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "pack_unit_id" INTEGER NOT NULL,
    "batch_no" VARCHAR(50) NOT NULL,
    "mfg_date" DATE,
    "expiry_date" DATE NOT NULL,
    "mrp" DECIMAL(12,2) NOT NULL,
    "selling_price" DECIMAL(12,2) NOT NULL,
    "cost_price" DECIMAL(12,2) NOT NULL,
    "qty_on_hand" INTEGER NOT NULL DEFAULT 0,
    "barcode" VARCHAR(50),
    "rack" VARCHAR(50),
    "supplier_id" INTEGER,
    "grn_number" VARCHAR(30),
    "state" VARCHAR(15) NOT NULL DEFAULT 'Active',
    "block_reason" VARCHAR(250),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" SERIAL NOT NULL,
    "date" DATE NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "batch_id" INTEGER NOT NULL,
    "movement_type" VARCHAR(20) NOT NULL,
    "ref_no" VARCHAR(50) NOT NULL,
    "in_qty" INTEGER NOT NULL DEFAULT 0,
    "out_qty" INTEGER NOT NULL DEFAULT 0,
    "value" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "note" VARCHAR(250),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_invoices" (
    "id" SERIAL NOT NULL,
    "invoice_number" VARCHAR(30),
    "invoice_date" DATE NOT NULL,
    "customer_id" INTEGER,
    "customer_name" VARCHAR(100) NOT NULL,
    "doctor_id" INTEGER,
    "prescription_no" VARCHAR(50),
    "payment_mode" VARCHAR(20) NOT NULL,
    "paid_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" VARCHAR(10) NOT NULL,
    "sub_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "item_discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "bill_discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "gst_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "round_off" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "grand_total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "cancel_reason" VARCHAR(250),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_items" (
    "id" SERIAL NOT NULL,
    "invoice_id" INTEGER NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "batch_id" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,
    "rate" DECIMAL(12,2) NOT NULL,
    "mrp" DECIMAL(12,2) NOT NULL,
    "discount_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "gst_rate" INTEGER NOT NULL,
    "line_total" DECIMAL(12,2) NOT NULL,
    "cost_price" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "sales_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "category" VARCHAR(20) NOT NULL,
    "severity" VARCHAR(10) NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "message" VARCHAR(500) NOT NULL,
    "channel" VARCHAR(10) NOT NULL DEFAULT 'In-app',
    "dedupe_key" VARCHAR(100) NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "acknowledged" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" SERIAL NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" INTEGER,
    "user_name" VARCHAR(100) NOT NULL,
    "action" VARCHAR(20) NOT NULL,
    "entity" VARCHAR(50) NOT NULL,
    "record_id" VARCHAR(50),
    "method" VARCHAR(10) NOT NULL,
    "path" VARCHAR(250) NOT NULL,
    "after_value" JSONB,
    "ip_address" VARCHAR(64),

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_code_key" ON "users"("code");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "categories_parent_id_name_key" ON "categories"("parent_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "gst_rates_category_id_effective_from_key" ON "gst_rates"("category_id", "effective_from");

-- CreateIndex
CREATE UNIQUE INDEX "pack_units_pack_type_quantity_base_unit_key" ON "pack_units"("pack_type", "quantity", "base_unit");

-- CreateIndex
CREATE UNIQUE INDEX "compositions_name_key_key" ON "compositions"("name_key");

-- CreateIndex
CREATE UNIQUE INDEX "medicines_code_key" ON "medicines"("code");

-- CreateIndex
CREATE UNIQUE INDEX "medicine_packs_sku_key" ON "medicine_packs"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "medicine_packs_barcode_key" ON "medicine_packs"("barcode");

-- CreateIndex
CREATE INDEX "lookup_values_type_sort_order_idx" ON "lookup_values"("type", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "lookup_values_type_value_key_key" ON "lookup_values"("type", "value_key");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_gstin_key" ON "suppliers"("gstin");

-- CreateIndex
CREATE INDEX "supplier_ledger_supplier_id_date_idx" ON "supplier_ledger"("supplier_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "customers_phone_key" ON "customers"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "doctors_registration_no_key" ON "doctors"("registration_no");

-- CreateIndex
CREATE UNIQUE INDEX "staff_employee_id_key" ON "staff"("employee_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_pan_key" ON "staff"("pan");

-- CreateIndex
CREATE UNIQUE INDEX "staff_aadhaar_key" ON "staff"("aadhaar");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_po_number_key" ON "purchase_orders"("po_number");

-- CreateIndex
CREATE UNIQUE INDEX "stock_ins_grn_number_key" ON "stock_ins"("grn_number");

-- CreateIndex
CREATE UNIQUE INDEX "stock_ins_supplier_id_invoice_no_key" ON "stock_ins"("supplier_id", "invoice_no");

-- CreateIndex
CREATE INDEX "batches_medicine_id_expiry_date_idx" ON "batches"("medicine_id", "expiry_date");

-- CreateIndex
CREATE INDEX "stock_movements_batch_id_id_idx" ON "stock_movements"("batch_id", "id");

-- CreateIndex
CREATE INDEX "stock_movements_medicine_id_date_idx" ON "stock_movements"("medicine_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "sales_invoices_invoice_number_key" ON "sales_invoices"("invoice_number");

-- CreateIndex
CREATE INDEX "sales_invoices_invoice_date_idx" ON "sales_invoices"("invoice_date");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_dedupe_key_key" ON "notifications"("dedupe_key");

-- CreateIndex
CREATE INDEX "audit_logs_entity_timestamp_idx" ON "audit_logs"("entity", "timestamp");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gst_rates" ADD CONSTRAINT "gst_rates_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicines" ADD CONSTRAINT "medicines_sub_category_id_fkey" FOREIGN KEY ("sub_category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicine_compositions" ADD CONSTRAINT "medicine_compositions_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicine_compositions" ADD CONSTRAINT "medicine_compositions_composition_id_fkey" FOREIGN KEY ("composition_id") REFERENCES "compositions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicine_packs" ADD CONSTRAINT "medicine_packs_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "medicine_packs" ADD CONSTRAINT "medicine_packs_pack_unit_id_fkey" FOREIGN KEY ("pack_unit_id") REFERENCES "pack_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_ledger" ADD CONSTRAINT "supplier_ledger_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_payments" ADD CONSTRAINT "customer_payments_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_items" ADD CONSTRAINT "purchase_order_items_pack_unit_id_fkey" FOREIGN KEY ("pack_unit_id") REFERENCES "pack_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_ins" ADD CONSTRAINT "stock_ins_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_ins" ADD CONSTRAINT "stock_ins_purchase_order_id_fkey" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_in_lines" ADD CONSTRAINT "stock_in_lines_stock_in_id_fkey" FOREIGN KEY ("stock_in_id") REFERENCES "stock_ins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_in_lines" ADD CONSTRAINT "stock_in_lines_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_in_lines" ADD CONSTRAINT "stock_in_lines_pack_unit_id_fkey" FOREIGN KEY ("pack_unit_id") REFERENCES "pack_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_in_batches" ADD CONSTRAINT "stock_in_batches_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "stock_in_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_in_batches" ADD CONSTRAINT "stock_in_batches_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_pack_unit_id_fkey" FOREIGN KEY ("pack_unit_id") REFERENCES "pack_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "doctors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_items" ADD CONSTRAINT "sales_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "sales_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_items" ADD CONSTRAINT "sales_items_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_items" ADD CONSTRAINT "sales_items_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
