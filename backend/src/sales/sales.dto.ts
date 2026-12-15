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
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { DATE_RULE } from '../common/rules';
import { IsLookup } from '../lookup/lookup.validator';

export const SALE_STATUS = {
  HELD: 'Held',
  PAID: 'Paid',
  CREDIT: 'Credit',
  CANCELLED: 'Cancelled',
} as const;
export const SAVE_STATUSES = [
  SALE_STATUS.HELD,
  SALE_STATUS.PAID,
  SALE_STATUS.CREDIT,
];

export class SaleItemDto {
  @ApiProperty({
    description: 'Batch to sell from (see GET /sales/sellable-batches).',
  })
  @IsInt()
  batchId!: number;

  @ApiProperty({ description: 'Packs sold.' })
  @IsInt()
  @IsPositive()
  qty!: number;

  @ApiPropertyOptional({ description: 'Item discount, percent.' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  discountPct?: number;
}

export class SaveSaleDto {
  @ApiProperty({
    enum: SAVE_STATUSES,
    description:
      'Held keeps the bill open and changes no stock; Paid / Credit finalise it.',
  })
  @IsIn(SAVE_STATUSES)
  status!: string;

  @ApiPropertyOptional({ description: 'Defaults to today.' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'Date must be yyyy-MM-dd.' })
  invoiceDate?: string;

  @ApiPropertyOptional({ description: 'Leave out for a walk-in customer.' })
  @IsOptional()
  @IsInt()
  customerId?: number;

  @ApiPropertyOptional({
    description: 'Walk-in name; ignored when customerId is given.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  customerName?: string;

  @ApiPropertyOptional({
    description: 'Needed for Schedule H / H1 / X medicines.',
  })
  @IsOptional()
  @IsInt()
  doctorId?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  prescriptionNo?: string;

  @ApiProperty({
    example: 'Cash',
    description: 'A Billing Payment Mode from Master Data.',
  })
  @IsString()
  @IsLookup('SALE_PAYMENT_MODE')
  paymentMode!: string;

  @ApiPropertyOptional({
    description:
      'Credit bills: amount paid now (0 by default). Paid bills are always paid in full.',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  paidAmount?: number;

  @ApiPropertyOptional({
    description: 'Discount on the whole bill, in rupees.',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  billDiscount?: number;

  @ApiProperty({ type: [SaleItemDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one item.' })
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items!: SaleItemDto[];
}

export class CancelSaleDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  reason!: string;
}

export interface SellableBatchView {
  batchId: number;
  batchNo: string;
  expiryDate: string;
  availableQty: number;
  mrp: number;
  sellingPrice: number;
  packUnitId: number;
  packLabel: string;
  nearExpiry: boolean;
}

export interface SaleItemView {
  id: number;
  medicineId: number;
  medicineName: string;
  scheduleType: string;
  batchId: number;
  batchNo: string;
  expiryDate: string;
  packLabel: string;
  qty: number;
  rate: number;
  mrp: number;
  discountPct: number;
  gstRate: number;
  lineTotal: number;
}

export interface SaleView {
  id: number;
  invoiceNumber: string | null;
  invoiceDate: string;
  customerId: number | null;
  customerName: string;
  customerPhone: string | null;
  doctorId: number | null;
  doctorName: string | null;
  prescriptionNo: string | null;
  paymentMode: string;
  paidAmount: number;
  balanceDue: number;
  status: string;
  subTotal: number;
  itemDiscount: number;
  billDiscount: number;
  gstTotal: number;
  roundOff: number;
  grandTotal: number;
  cancelReason: string | null;
  items: SaleItemView[];
}
