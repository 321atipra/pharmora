import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { DATE_RULE, GSTIN_RULE, PHONE_RULE } from '../common/rules';
import { API_STATUSES, type ApiStatus } from '../common/status';

export const CUSTOMER_TYPES = ['Walk-in', 'Registered', 'Credit'];
export const CUSTOMER_PAYMENT_MODES = ['Cash', 'Card', 'UPI', 'Bank Transfer'];

export class SaveCustomerDto {
  @ApiProperty({ example: 'Ramesh Kulkarni' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: '9822012345' })
  @Matches(PHONE_RULE, { message: 'Enter a valid 10-digit mobile number.' })
  phone!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(GSTIN_RULE, { message: 'Enter a valid 15-character GSTIN.' })
  gstin?: string;

  @ApiProperty({ enum: CUSTOMER_TYPES })
  @IsIn(CUSTOMER_TYPES)
  customerType!: string;

  @ApiProperty({
    example: 10000,
    description: 'Used only for Credit customers.',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  creditLimit!: number;

  @ApiProperty({ enum: API_STATUSES })
  @IsIn(API_STATUSES)
  status!: ApiStatus;
}

export class CustomerPaymentDto {
  @ApiProperty({ example: '2026-12-15' })
  @Matches(DATE_RULE, { message: 'Date must be yyyy-MM-dd.' })
  date!: string;

  @ApiProperty({ example: 1500 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiProperty({ enum: CUSTOMER_PAYMENT_MODES })
  @IsIn(CUSTOMER_PAYMENT_MODES)
  paymentMode!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  reference?: string;
}

export interface CustomerView {
  id: number;
  name: string;
  phone: string;
  address: string | null;
  gstin: string | null;
  customerType: string;
  creditLimit: number;
  /** Unpaid bill amounts minus payments received. */
  outstandingBalance: number;
  loyaltyPoints: number;
  status: ApiStatus;
  /** Has bills, so it can only be deactivated. */
  inUse: boolean;
}

export interface CustomerPurchaseView {
  id: number;
  invoiceNo: string;
  date: string;
  items: number;
  amount: number;
  status: string;
}
