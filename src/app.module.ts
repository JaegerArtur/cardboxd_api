import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import type { Request } from 'express';
import { ClsModule, type ClsService } from 'nestjs-cls';
import { AppController } from './app.controller';
import { CLS_IP, CLS_UA } from './common/cls/cls-keys';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { GamesModule } from './modules/games/games.module';
import { ListsModule } from './modules/lists/lists.module';
import { PlaySessionsModule } from './modules/play-sessions/play-sessions.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { UsersModule } from './modules/users/users.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        setup: (cls: ClsService, req: Request) => {
          cls.set(CLS_IP, req.ip);
          cls.set(CLS_UA, req.headers['user-agent']);
        },
      },
    }),
    PrismaModule,
    AuditModule,
    UsersModule,
    AuthModule,
    GamesModule,
    ReviewsModule,
    ListsModule,
    PlaySessionsModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
