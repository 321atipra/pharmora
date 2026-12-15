import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Observable, tap } from 'rxjs';
import type { AuthRequest } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

const WRITE_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];
/** Never logged: login, password change. */
const SKIP_PREFIXES = ['/api/auth'];
const SECRET_KEY = /password|token|secret|aadhaar/i;
const MAX_JSON = 20_000;

/** Last word of a POST path that names an action, e.g. /sales/5/cancel → Cancel. */
const ACTIONS: Record<string, string> = {
  post: 'Post',
  approve: 'Approve',
  cancel: 'Cancel',
  block: 'Block',
  unblock: 'Unblock',
  'write-off': 'Write Off',
  return: 'Return',
  payments: 'Payment',
  'gst-rates': 'GST Rate',
  adjustments: 'Adjust',
  opening: 'Opening',
  read: 'Read',
  'read-all': 'Read',
  acknowledge: 'Acknowledge',
  scan: 'Scan',
};

/** Drops secrets and keeps the stored JSON small. */
function scrub(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  const json = JSON.stringify(value, (k, v: unknown) =>
    SECRET_KEY.test(k) ? '[hidden]' : v,
  );
  if (!json) return undefined;
  if (json.length > MAX_JSON) return { truncated: true, size: json.length };
  return JSON.parse(json) as Prisma.InputJsonValue;
}

/** Writes one audit_logs row for every successful change made through the API. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);
  private readonly names = new Map<number, string>();

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const path = (req.originalUrl ?? req.url).split('?')[0];
    if (
      !WRITE_METHODS.includes(req.method) ||
      SKIP_PREFIXES.some((p) => path.startsWith(p))
    ) {
      return next.handle();
    }
    return next.handle().pipe(
      tap((body: unknown) => {
        // logging must never fail the request
        this.write(req, path, body).catch((err: unknown) =>
          this.logger.warn(`Audit write failed: ${String(err)}`),
        );
      }),
    );
  }

  private async write(
    req: AuthRequest,
    path: string,
    body: unknown,
  ): Promise<void> {
    const parts = path
      .replace(/^\/api\//, '')
      .split('/')
      .filter(Boolean);
    const entity = parts[0] ?? 'unknown';
    const idPart = parts.find((p) => /^\d+$/.test(p));
    const last = parts.at(-1) ?? '';

    let action: string;
    if (req.method === 'DELETE') action = 'Delete';
    else if (req.method === 'PUT' || req.method === 'PATCH') action = 'Update';
    else action = ACTIONS[last] ?? 'Create';

    const created = body as { id?: unknown } | undefined;
    const recordId =
      idPart ??
      (typeof created?.id === 'number' || typeof created?.id === 'string'
        ? String(created.id)
        : null);

    const userId = req.user?.sub ?? null;
    await this.prisma.auditLog.create({
      data: {
        userId,
        userName: userId ? await this.userName(userId) : 'System',
        action,
        entity,
        recordId,
        method: req.method,
        path: path.slice(0, 250),
        afterValue:
          req.method === 'DELETE' ? undefined : scrub(body ?? req.body),
        ipAddress: (req.ip ?? '').slice(0, 64) || null,
      },
    });
  }

  private async userName(id: number): Promise<string> {
    const cached = this.names.get(id);
    if (cached) return cached;
    const u = await this.prisma.user.findUnique({
      where: { id },
      select: { name: true },
    });
    const name = u?.name ?? `User ${id}`;
    this.names.set(id, name);
    return name;
  }
}
