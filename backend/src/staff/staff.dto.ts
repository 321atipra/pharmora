import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import {
  AADHAAR_RULE,
  DATE_RULE,
  PAN_RULE,
  PHONE_RULE,
  PINCODE_RULE,
} from '../common/rules';
import { API_STATUSES, type ApiStatus } from '../common/status';
import { IsLookup } from '../lookup/lookup.validator';

export class AddressDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  houseStreet!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  areaLocality?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  landmark?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  city!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  district?: string;

  @ApiProperty({
    example: 'Maharashtra',
    description: 'A State from Master Data.',
  })
  @IsString()
  @IsLookup('STATE')
  state!: string;

  @ApiProperty({ example: '411001' })
  @Matches(PINCODE_RULE, { message: 'Enter a valid 6-digit PIN code.' })
  pincode!: string;
}

export class SaveStaffDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({ example: 'EMP-0007' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  employeeId!: string;

  @ApiProperty({ example: '9822012345' })
  @Matches(PHONE_RULE, { message: 'Enter a valid 10-digit mobile number.' })
  phone!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ example: '2025-06-01' })
  @Matches(DATE_RULE, { message: 'Date must be yyyy-MM-dd.' })
  joiningDate!: string;

  @ApiPropertyOptional({
    example: 'Female',
    description: 'A Gender from Master Data.',
  })
  @IsOptional()
  @IsString()
  @IsLookup('GENDER')
  gender?: string;

  @ApiPropertyOptional({ example: '1994-02-17' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'Date must be yyyy-MM-dd.' })
  dateOfBirth?: string;

  @ApiPropertyOptional({ type: AddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  permanentAddress?: AddressDto;

  @ApiPropertyOptional({ type: AddressDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AddressDto)
  communicationAddress?: AddressDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sameAsPermanent?: boolean;

  @ApiPropertyOptional({ example: 'ABCDE1234F' })
  @IsOptional()
  @Matches(PAN_RULE, { message: 'Enter a valid PAN, e.g. ABCDE1234F.' })
  pan?: string;

  @ApiPropertyOptional({
    example: '234567890123',
    description: '12 digits, no spaces.',
  })
  @IsOptional()
  @Matches(AADHAAR_RULE, { message: 'Enter a valid 12-digit Aadhaar number.' })
  aadhaar?: string;

  @ApiProperty({ enum: API_STATUSES })
  @IsIn(API_STATUSES)
  status!: ApiStatus;
}

export interface StaffView {
  id: number;
  name: string;
  employeeId: string;
  phone: string;
  email: string | null;
  joiningDate: string;
  gender: string | null;
  dateOfBirth: string | null;
  permanentAddress: AddressDto | null;
  communicationAddress: AddressDto | null;
  sameAsPermanent: boolean;
  pan: string | null;
  /** Masked ("XXXX XXXX 1234") in lists; full only when one record is opened. */
  aadhaar: string | null;
  status: ApiStatus;
}
