import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { AuditAction } from '../../../generated/prisma/enums';
import { Prisma } from '../../../generated/prisma/client';
import { CLS_IP, CLS_UA, CLS_USER_ID } from '../../common/cls/cls-keys';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuditLogInput {
  action: AuditAction;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cls: ClsService,
  ) {}

  async log(input: AuditLogInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: input.action,
          entity: input.entity,
          entityId: input.entityId,
          before:
            input.before === undefined
              ? Prisma.JsonNull
              : (input.before as Prisma.InputJsonValue),
          after:
            input.after === undefined
              ? Prisma.JsonNull
              : (input.after as Prisma.InputJsonValue),
          userId: this.cls.get<string | undefined>(CLS_USER_ID) ?? null,
          ip: this.cls.get<string | undefined>(CLS_IP) ?? null,
          userAgent: this.cls.get<string | undefined>(CLS_UA) ?? null,
        },
      });
    } catch (err) {
      this.logger.warn(
        `failed to write AuditLog (${input.action} ${input.entity}:${input.entityId}): ${(err as Error).message}`,
      );
    }
  }
}
