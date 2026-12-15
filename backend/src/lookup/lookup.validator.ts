import { Injectable } from '@nestjs/common';
import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { LookupService } from './lookup.service';
import { LOOKUP_TYPES, LookupType } from './lookup.types';

/** Checks a DTO field against the Master Data list for its type. */
@ValidatorConstraint({ name: 'isLookup', async: true })
@Injectable()
export class LookupValidator implements ValidatorConstraintInterface {
  constructor(private readonly lookups: LookupService) {}

  validate(value: unknown, args: ValidationArguments): Promise<boolean> {
    const [type] = args.constraints as [LookupType];
    return this.lookups.exists(type, value);
  }

  defaultMessage(args: ValidationArguments): string {
    const [type] = args.constraints as [LookupType];
    return `${args.property} must be a ${LOOKUP_TYPES[type].label} listed in Master Data.`;
  }
}

export function IsLookup(type: LookupType, options?: ValidationOptions) {
  return (target: object, propertyName: string): void => {
    registerDecorator({
      target: target.constructor,
      propertyName,
      options,
      constraints: [type],
      validator: LookupValidator,
    });
  };
}
