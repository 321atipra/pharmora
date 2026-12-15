import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { DATE_RULE } from '../common/rules';
import { IsLookup } from '../lookup/lookup.validator';

export const DISCOUNT_TYPES = ['Percent', 'Amount'];
export const STOCK_IN_STATUS = { DRAFT: 'Draft', POSTED: 'Posted' } as const;

const DATE_MSG = { message: 'Date must be yyyy-MM-dd.' };

export class StockInBatchDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  batchNo!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(DATE_RULE, DATE_MSG)
  mfgDate?: string;

  @ApiProperty()
  @Matches(DATE_RULE, DATE_MSG)
  expiryDate!: string;

  @ApiProperty({ description: 'MRP per pack.' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  mrp!: number;

  @ApiPropertyOptional({
    description: 'Selling price per pack; defaults to MRP.',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  sellingPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  barcode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  rack?: string;

  @ApiProperty({ description: 'Packs billed by the supplier.' })
  @IsInt()
  @Min(0)
  receivedQty!: number;

  @ApiPropertyOptional({ description: 'Free packs (not billed).' })
  @IsOptional()
  @IsInt()
  @Min(0)
  freeQty?: number;

  @ApiPropertyOptional({ description: 'Damaged / short packs sent back.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  rejectedQty?: number;
}

export class StockInLineDto {
  @ApiProperty()
  @IsInt()
  medicineId!: number;

  @ApiProperty()
  @IsInt()
  packUnitId!: number;

  @ApiProperty({ description: 'Supplier rate per pack, excluding GST.' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  purchaseRate!: number;

  @ApiPropertyOptional({ enum: DISCOUNT_TYPES })
  @IsOptional()
  @IsIn(DISCOUNT_TYPES)
  discountType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  discountValue?: number;

  @ApiPropertyOptional({
    description: 'Defaults to the HSN code of the medicine pack.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  hsnCode?: string;

  @ApiProperty({ type: [StockInBatchDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Each line needs at least one batch.' })
  @ValidateNested({ each: true })
  @Type(() => StockInBatchDto)
  batches!: StockInBatchDto[];
}

export class SaveStockInDto {
  @ApiProperty()
  @IsInt()
  supplierId!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  purchaseOrderId?: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  invoiceNo!: string;

  @ApiProperty()
  @Matches(DATE_RULE, DATE_MSG)
  invoiceDate!: string;

  @ApiProperty()
  @Matches(DATE_RULE, DATE_MSG)
  receivedDate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  remarks?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  invoiceDiscount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  additionalCharges?: number;

  @ApiPropertyOptional({
    example: 'UPI',
    description: 'A Payment Mode from Master Data.',
  })
  @IsOptional()
  @IsString()
  @IsLookup('PAYMENT_MODE')
  paymentMode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  amountPaid?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(DATE_RULE, DATE_MSG)
  paymentDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  paymentRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(DATE_RULE, DATE_MSG)
  dueDate?: string;

  @ApiProperty({ type: [StockInLineDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one medicine.' })
  @ValidateNested({ each: true })
  @Type(() => StockInLineDto)
  lines!: StockInLineDto[];
}

export interface StockInBatchView {
  id: number;
  batchNo: string;
  mfgDate: string | null;
  expiryDate: string;
  mrp: number;
  sellingPrice: number;
  barcode: string | null;
  rack: string | null;
  receivedQty: number;
  freeQty: number;
  rejectedQty: number;
  acceptedQty: number;
  batchId: number | null;
}

export interface StockInLineView {
  id: number;
  medicineId: number;
  medicineName: string;
  packUnitId: number;
  packLabel: string;
  purchaseRate: number;
  discountType: string;
  discountValue: number;
  gstRate: number;
  hsnCode: string;
  gross: number;
  discount: number;
  taxable: number;
  gst: number;
  total: number;
  batches: StockInBatchView[];
}

export interface StockInView {
  id: number;
  grnNumber: string;
  supplierId: number;
  supplierName: string;
  purchaseOrderId: number | null;
  poNumber: string | null;
  invoiceNo: string;
  invoiceDate: string;
  receivedDate: string;
  remarks: string | null;
  status: string;
  paymentMode: string | null;
  paymentDate: string | null;
  paymentRef: string | null;
  dueDate: string | null;
  subtotal: number;
  lineDiscount: number;
  invoiceDiscount: number;
  taxable: number;
  gst: number;
  additionalCharges: number;
  invoiceTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: 'Unpaid' | 'Partially Paid' | 'Paid';
  postedAt: string | null;
  lines: StockInLineView[];
}
