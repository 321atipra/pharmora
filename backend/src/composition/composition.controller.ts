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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CompositionView, SaveCompositionDto } from './composition.dto';
import { CompositionService } from './composition.service';

@ApiTags('Generic Names')
@ApiBearerAuth()
@Controller('compositions')
export class CompositionController {
  constructor(private readonly service: CompositionService) {}

  @Get()
  findAll(): Promise<CompositionView[]> {
    return this.service.findAll();
  }

  @Post()
  create(@Body() dto: SaveCompositionDto): Promise<CompositionView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveCompositionDto,
  ): Promise<CompositionView> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
