import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { range, ReportService } from './report.service';

const FROM = {
  name: 'from',
  required: false,
  description: 'yyyy-MM-dd; default: first of this month',
};
const TO = {
  name: 'to',
  required: false,
  description: 'yyyy-MM-dd; default: today',
};

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportController {
  constructor(private readonly service: ReportService) {}

  @Get('sales')
  @ApiQuery(FROM)
  @ApiQuery(TO)
  sales(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.sales(range(from, to));
  }

  @Get('purchases')
  @ApiQuery(FROM)
  @ApiQuery(TO)
  purchases(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.purchases(range(from, to));
  }

  @Get('stock-valuation')
  stockValuation() {
    return this.service.stockValuation();
  }

  @Get('gst')
  @ApiQuery(FROM)
  @ApiQuery(TO)
  gst(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.gst(range(from, to));
  }

  @Get('expiry')
  @ApiQuery({ name: 'days', required: false, type: Number })
  expiry(@Query('days') days?: string) {
    return this.service.expiry(
      days ? Math.max(0, Number(days) || 0) : undefined,
    );
  }
}
