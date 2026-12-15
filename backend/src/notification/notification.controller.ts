import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { NotificationService, NotificationView } from './notification.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationController {
  constructor(private readonly service: NotificationService) {}

  @Get()
  @ApiQuery({ name: 'unread', required: false, type: Boolean })
  @ApiQuery({
    name: 'category',
    required: false,
    enum: [
      'Low Stock',
      'Near Expiry',
      'Expired',
      'Payment Due',
      'Credit Limit',
      'System',
    ],
  })
  findAll(
    @Query('unread') unread?: string,
    @Query('category') category?: string,
  ): Promise<NotificationView[]> {
    return this.service.findAll({ unread: unread === 'true', category });
  }

  @Get('unread-count')
  unreadCount(): Promise<{ count: number }> {
    return this.service.unreadCount();
  }

  /** Raises any new stock / expiry alerts. */
  @Post('scan')
  scan(): Promise<{ created: number }> {
    return this.service.scan();
  }

  @Post('read-all')
  markAllRead(): Promise<{ updated: number }> {
    return this.service.markAllRead();
  }

  @Post(':id/read')
  markRead(@Param('id', ParseIntPipe) id: number): Promise<NotificationView> {
    return this.service.markRead(id);
  }

  @Post(':id/acknowledge')
  acknowledge(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<NotificationView> {
    return this.service.acknowledge(id);
  }
}
