import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { toDate } from '../common/dates';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditLogView {
  id: number;
  timestamp: string;
  userId: number | null;
  userName: string;
  action: string;
  entity: string;
  recordId: string | null;
  method: string;
  path: string;
  afterValue: unknown;
  ipAddress: string | null;
}

@ApiTags('Audit log')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first. */
  @Get()
  @ApiQuery({
    name: 'entity',
    required: false,
    description: 'e.g. sales, medicines',
  })
  @ApiQuery({ name: 'action', required: false })
  @ApiQuery({ name: 'userId', required: false, type: Number })
  @ApiQuery({ name: 'from', required: false, description: 'yyyy-MM-dd' })
  @ApiQuery({ name: 'to', required: false, description: 'yyyy-MM-dd' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'default 200, max 1000',
  })
  async findAll(
    @Query('entity') entity?: string,
    @Query('action') action?: string,
    @Query('userId') userId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ): Promise<AuditLogView[]> {
    const end = to ? new Date(toDate(to).getTime() + 86_400_000) : undefined;
    const rows = await this.prisma.auditLog.findMany({
      where: {
        entity,
        action,
        userId: userId ? Number(userId) : undefined,
        timestamp: { gte: from ? toDate(from) : undefined, lt: end },
      },
      orderBy: { id: 'desc' },
      take: Math.min(Math.max(Number(limit) || 200, 1), 1000),
    });
    return rows.map((r) => ({
      id: r.id,
      timestamp: r.timestamp.toISOString(),
      userId: r.userId,
      userName: r.userName,
      action: r.action,
      entity: r.entity,
      recordId: r.recordId,
      method: r.method,
      path: r.path,
      afterValue: r.afterValue,
      ipAddress: r.ipAddress,
    }));
  }
}
