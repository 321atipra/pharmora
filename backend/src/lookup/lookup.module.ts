import { Global, Module } from '@nestjs/common';
import { LookupController } from './lookup.controller';
import { LookupService } from './lookup.service';
import { LookupValidator } from './lookup.validator';

/** Global so any DTO can use @IsLookup(...) through the validator. */
@Global()
@Module({
  controllers: [LookupController],
  providers: [LookupService, LookupValidator],
  exports: [LookupService, LookupValidator],
})
export class LookupModule {}
