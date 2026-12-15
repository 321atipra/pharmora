import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import {
  CancelSaleDto,
  SaleView,
  SaveSaleDto,
  SellableBatchView,
} from './sales.dto';
import { SalesService } from './sales.service';

@ApiTags('Sales')
@ApiBearerAuth()
@Controller('sales')
export class SalesController {
  constructor(private readonly service: SalesService) {}

  @Get()
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['Held', 'Paid', 'Credit', 'Cancelled'],
  })
  @ApiQuery({ name: 'from', required: false, description: 'yyyy-MM-dd' })
  @ApiQuery({ name: 'to', required: false, description: 'yyyy-MM-dd' })
  @ApiQuery({ name: 'customerId', required: false, type: Number })
  findAll(
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('customerId') customerId?: string,
  ): Promise<SaleView[]> {
    return this.service.findAll({
      status,
      from,
      to,
      customerId: customerId ? Number(customerId) : undefined,
    });
  }

  /** Must stay above ':id'. */
  @Get('sellable-batches')
  @ApiQuery({ name: 'medicineId', type: Number })
  @ApiQuery({ name: 'packUnitId', required: false, type: Number })
  sellableBatches(
    @Query('medicineId', ParseIntPipe) medicineId: number,
    @Query('packUnitId') packUnitId?: string,
  ): Promise<SellableBatchView[]> {
    return this.service.sellableBatches(
      medicineId,
      packUnitId ? Number(packUnitId) : undefined,
    );
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<SaleView> {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: SaveSaleDto): Promise<SaleView> {
    return this.service.create(dto);
  }

  /** Edits a held bill; status Paid / Credit finalises it. */
  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveSaleDto,
  ): Promise<SaleView> {
    return this.service.update(id, dto);
  }

  @Post(':id/cancel')
  cancel(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CancelSaleDto,
  ): Promise<SaleView> {
    return this.service.cancel(id, dto.reason);
  }

  /** Deletes a held bill. */
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
