import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StoreSettings } from '@prisma/client';
import { StoreSettingsDto } from './settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  /** The store's details (Store Information pop-up, bill header). */
  @Get('store')
  getStore(): Promise<StoreSettings> {
    return this.service.getStore();
  }

  @Put('store')
  saveStore(@Body() dto: StoreSettingsDto): Promise<StoreSettings> {
    return this.service.saveStore(dto);
  }
}
