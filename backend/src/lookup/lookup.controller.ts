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
  CreateLookupDto,
  LookupTypeView,
  LookupView,
  UpdateLookupDto,
} from './lookup.dto';
import { LookupService } from './lookup.service';
import { LOOKUP_TYPE_KEYS, LOOKUP_TYPES, LookupType } from './lookup.types';

@ApiTags('Master Data')
@ApiBearerAuth()
@Controller('lookups')
export class LookupController {
  constructor(private readonly service: LookupService) {}

  @Get('types')
  types(): LookupTypeView[] {
    return this.service.types();
  }

  @Get()
  @ApiQuery({ name: 'type', required: false, enum: LOOKUP_TYPE_KEYS })
  findAll(@Query('type') type?: string): Promise<LookupView[]> {
    return this.service.findAll(
      type && type in LOOKUP_TYPES ? (type as LookupType) : undefined,
    );
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<LookupView> {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateLookupDto): Promise<LookupView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLookupDto,
  ): Promise<LookupView> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
