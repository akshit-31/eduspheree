import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import type { Request } from 'express';
import { PrismaService } from '../../config/prisma/prisma.module';
import type { JwtPayload } from '../decorators/current-user.decorator';

export const AUDIT_ACTION_KEY = 'audit_action';
export const AUDIT_ENTITY_KEY = 'audit_entity';

/** Decorator to mark a controller method for audit logging */
export function AuditLog(action: string, entityType: string) {
  return function (
    target: object,
    key: string,
    descriptor: PropertyDescriptor,
  ) {
    Reflect.defineMetadata(
      AUDIT_ACTION_KEY,
      action,
      descriptor.value as object,
    );
    Reflect.defineMetadata(
      AUDIT_ENTITY_KEY,
      entityType,
      descriptor.value as object,
    );
    return descriptor;
  };
}

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditLogInterceptor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const action = this.reflector.get<string>(
      AUDIT_ACTION_KEY,
      context.getHandler(),
    );
    const entityType = this.reflector.get<string>(
      AUDIT_ENTITY_KEY,
      context.getHandler(),
    );

    // Only log methods decorated with @AuditLog()
    if (!action || !entityType) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user as JwtPayload | undefined;
    const ip =
      (request.headers['x-forwarded-for'] as string) || request.ip || '';
    const userAgent = request.headers['user-agent'] ?? '';

    return next.handle().pipe(
      tap(async (responseBody: unknown) => {
        if (!user) return;

        try {
          // Extract entityId from params or response body
          const entityId: string | undefined =
            (request.params.id as string | undefined) ??
            ((responseBody as Record<string, unknown>)?.id as
              | string
              | undefined);

          const schoolId: string | undefined =
            (request.params.schoolId as string | undefined) ??
            ((responseBody as Record<string, unknown>)?.schoolId as
              | string
              | undefined);

          await this.prisma.auditLog.create({
            data: {
              adminUserId: user.userId,
              actorEmail: user.email,
              schoolId: schoolId ?? null,
              action,
              entityType,
              entityId: entityId ?? null,
              description: `${user.email} performed ${action} on ${entityType}${entityId ? ` (${entityId})` : ''}`,
              ipAddress: ip,
              userAgent,
            },
          });
        } catch (err) {
          // Never let audit log failure break the response
          this.logger.error('Failed to write audit log', err);
        }
      }),
    );
  }
}
