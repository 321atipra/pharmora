import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

/** Same rule as the frontend: 8+ characters with a letter, a number and a symbol. */
export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export class LoginDto {
  @ApiProperty({
    example: 'admin@pharmora.in',
    description: 'Email or user code (e.g. PHR-001).',
  })
  @IsString()
  @IsNotEmpty()
  email!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  password!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  currentPassword!: string;

  @ApiProperty({
    description: '8+ characters with a letter, a number and a symbol.',
  })
  @IsString()
  @MinLength(8)
  @Matches(PASSWORD_RULE, {
    message:
      'Password must have 8+ characters with a letter, a number and a symbol.',
  })
  newPassword!: string;
}
