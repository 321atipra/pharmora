import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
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

export const PAYMENT_TERMS = [
  'Advance',
  'COD',
  'Net 15',
  'Net 30',
  'Net 45',
  'Net 60',
  'Net 90',
];
export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Card', 'Cheque'];

export class SaveSupplierDto {
  @ApiProperty({ example: 'MedPlus Distributors' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ example: '27ABCDE1234F1Z5' })
  @IsOptional()
  @Matches(GSTIN_RULE, { message: 'Enter a valid 15-character GSTIN.' })
  gstin?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  drugLicenseNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  contactPerson?: string;

  @ApiProperty({ example: '9822012345' })
  @Matches(PHONE_RULE, { message: 'Enter a valid 10-digit mobile number.' })
  phone!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiProperty({ enum: PAYMENT_TERMS })
  @IsIn(PAYMENT_TERMS)
  paymentTerm!: string;

  @ApiProperty({ enum: API_STATUSES })
  @IsIn(API_STATUSES)
  status!: ApiStatus;
}

export class SupplierPaymentDto {
  @ApiProperty({ example: '2026-12-15' })
  @Matches(DATE_RULE, { message: 'Date must be yyyy-MM-dd.' })
  date!: string;

  @ApiProperty({ example: 5000 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount!: number;

  @ApiProperty({ enum: PAYMENT_MODES })
  @IsIn(PAYMENT_MODES)
  paymentMode!: string;

  @ApiPropertyOptional({ example: 'UTR 4521…' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  reference?: string;
}

export interface SupplierView {
  id: number;
  name: string;
  gstin: string | null;
  drugLicenseNo: string | null;
  contactPerson: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  paymentTerm: string;
  status: ApiStatus;
  /** What the store owes this supplier. */
  outstandingBalance: number;
  /** Has purchases or ledger rows, so it can only be deactivated. */
  inUse: boolean;
}

export interface SupplierLedgerView {
  id: number;
  date: string;
  txnType: string;
  referenceNo: string;
  debit: number;
  credit: number;
  /** Running balance after this row. */
  balance: number;
}
