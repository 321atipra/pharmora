import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

/**
 * Turns database constraint errors into clear HTTP answers instead of a 500:
 * duplicate value → 409, record still in use → 409, record missing → 404.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  catch(
    error: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ): void {
    const res = host.switchToHttp().getResponse<Response>();
    const [status, message] = this.describe(error);
    res.status(status).json({ statusCode: status, message, code: error.code });
  }

  private describe(
    error: Prisma.PrismaClientKnownRequestError,
  ): [number, string] {
    switch (error.code) {
      case 'P2002': {
        const target = (error.meta?.target as string[] | undefined)?.join(', ');
        return [
          HttpStatus.CONFLICT,
          `A record with this ${target ?? 'value'} already exists.`,
        ];
      }
      case 'P2003':
      case 'P2014':
        return [
          HttpStatus.CONFLICT,
          'This record is used by other records and cannot be removed.',
        ];
      case 'P2025':
        return [HttpStatus.NOT_FOUND, 'Record not found.'];
      default:
        return [HttpStatus.BAD_REQUEST, error.message];
    }
  }
}
