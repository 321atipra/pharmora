import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { BatchStatus } from './stock-ledger';
import {
  BatchView,
  MovementView,
  OpeningStockDto,
  PurchaseReturnDto,
  ReasonDto,
  StockAdjustmentDto,
  StockSummaryView,
} from './stock.dto';
import { StockService } from './stock.service';

const optNum = (v?: string): number | undefined => (v ? Number(v) : undefined);

@ApiTags('Stock')
@ApiBearerAuth()
@Controller('stock')
export class StockController {
  constructor(private readonly service: StockService) {}

  @Get('summary')
  summary(): Promise<StockSummaryView[]> {
    return this.service.summary();
  }

  @Get('batches')
  @ApiQuery({ name: 'medicineId', required: false, type: Number })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['Active', 'Near Expiry', 'Expired', 'Blocked', 'Written Off'],
  })
  @ApiQuery({ name: 'includeEmpty', required: false, type: Boolean })
  batches(
    @Query('medicineId') medicineId?: string,
    @Query('status') status?: BatchStatus,
    @Query('includeEmpty') includeEmpty?: string,
  ): Promise<BatchView[]> {
    return this.service.batches({
      medicineId: optNum(medicineId),
      status,
      includeEmpty: includeEmpty === 'true',
    });
  }

  @Get('batches/:id')
  batch(@Param('id', ParseIntPipe) id: number): Promise<BatchView> {
    return this.service.batch(id);
  }

  @Get('movements')
  @ApiQuery({ name: 'medicineId', required: false, type: Number })
  @ApiQuery({ name: 'batchId', required: false, type: Number })
  @ApiQuery({ name: 'from', required: false, description: 'yyyy-MM-dd' })
  @ApiQuery({ name: 'to', required: false, description: 'yyyy-MM-dd' })
  movements(
    @Query('medicineId') medicineId?: string,
    @Query('batchId') batchId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<MovementView[]> {
    return this.service.movements({
      medicineId: optNum(medicineId),
      batchId: optNum(batchId),
      from,
      to,
    });
  }

  @Post('batches/:id/block')
  block(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReasonDto,
  ): Promise<BatchView> {
    return this.service.block(id, dto.reason);
  }

  @Post('batches/:id/unblock')
  unblock(@Param('id', ParseIntPipe) id: number): Promise<BatchView> {
    return this.service.unblock(id);
  }

  @Post('batches/:id/write-off')
  writeOff(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReasonDto,
  ): Promise<BatchView> {
    return this.service.writeOff(id, dto.reason);
  }

  @Post('batches/:id/return')
  returnToSupplier(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PurchaseReturnDto,
  ): Promise<BatchView> {
    return this.service.returnToSupplier(id, dto);
  }

  @Post('adjustments')
  adjust(@Body() dto: StockAdjustmentDto): Promise<BatchView> {
    return this.service.adjust(dto);
  }

  @Post('opening')
  opening(@Body() dto: OpeningStockDto): Promise<BatchView> {
    return this.service.opening(dto);
  }
}
