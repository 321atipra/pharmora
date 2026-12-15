import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { GSTIN_RULE, PHONE_RULE } from '../common/rules';

export class StoreSettingsDto {
  @ApiProperty({ example: 'Pharmora Pharmacy' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  storeName!: string;

  @ApiProperty({ example: 'MH-MZ1-123456' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  drugLicenseNo!: string;

  @ApiProperty({ example: '27ABCDE1234F1Z5' })
  @Matches(GSTIN_RULE, { message: 'Enter a valid 15-character GSTIN.' })
  gstin!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  address!: string;

  @ApiProperty({ example: '9822012345' })
  @Matches(PHONE_RULE, { message: 'Enter a valid 10-digit mobile number.' })
  phone!: string;

  @ApiProperty({ example: 'care@pharmora.in' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  ownerName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  pharmacistName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  pharmacistRegNo?: string;

  @ApiProperty({
    example: 'INV',
    description: 'Bill numbers look like INV-2026-0001.',
  })
  @Matches(/^[A-Z]{2,10}$/, { message: 'Use 2 to 10 capital letters.' })
  invoicePrefix!: string;

  @ApiProperty({
    example: 90,
    description: 'Days before expiry that count as near expiry.',
  })
  @IsInt()
  @Min(1)
  @Max(365)
  nearExpiryDays!: number;
}
