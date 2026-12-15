import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { PHONE_RULE } from '../common/rules';
import { API_STATUSES, type ApiStatus } from '../common/status';

export class SaveDoctorDto {
  @ApiProperty({ example: 'Dr. Anil Deshmukh' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    example: 'MMC-2011-04567',
    description: 'Medical council registration number.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  registrationNo!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  specialization?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  qualification?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  clinic?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(PHONE_RULE, { message: 'Enter a valid 10-digit mobile number.' })
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiProperty({ enum: API_STATUSES })
  @IsIn(API_STATUSES)
  status!: ApiStatus;
}

export interface DoctorView {
  id: number;
  name: string;
  registrationNo: string;
  specialization: string | null;
  qualification: string | null;
  clinic: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: ApiStatus;
  /** Bills that name this doctor. */
  prescriptionCount: number;
}
