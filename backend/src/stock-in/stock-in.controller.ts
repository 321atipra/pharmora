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
import { SaveStockInDto, StockInView } from './stock-in.dto';
import { StockInService } from './stock-in.service';

@ApiTags('Stock-in (GRN)')
@ApiBearerAuth()
@Controller('stock-ins')
export class StockInController {
  constructor(private readonly service: StockInService) {}

  @Get()
  @ApiQuery({ name: 'status', required: false, enum: ['Draft', 'Posted'] })
  @ApiQuery({ name: 'supplierId', required: false, type: Number })
  findAll(
    @Query('status') status?: string,
    @Query('supplierId') supplierId?: string,
  ): Promise<StockInView[]> {
    return this.service.findAll({
      status,
      supplierId: supplierId ? Number(supplierId) : undefined,
    });
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<StockInView> {
    return this.service.findOne(id);
  }

  /** Saves a draft (no stock change). */
  @Post()
  create(@Body() dto: SaveStockInDto): Promise<StockInView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveStockInDto,
  ): Promise<StockInView> {
    return this.service.update(id, dto);
  }

  /** Adds the stock and the supplier ledger entry; the receipt is locked afterwards. */
  @Post(':id/post')
  post(@Param('id', ParseIntPipe) id: number): Promise<StockInView> {
    return this.service.post(id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
