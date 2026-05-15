import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AppModule } from '../../src/app.module';

export interface TestApp {
  app: INestApplication;
  prisma: PrismaService;
  close: () => Promise<void>;
}

export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();

  const prisma = app.get(PrismaService);

  return {
    app,
    prisma,
    close: () => app.close(),
  };
}

export async function truncateAll(prisma: PrismaService): Promise<void> {
  // Limpa todas as tabelas de domínio (ordem importa por causa das FKs;
  // TRUNCATE ... CASCADE resolve isso de uma vez).
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE
       "AuditLog",
       "Comment",
       "Like",
       "Follow",
       "GameListItem",
       "GameList",
       "PlaySessionParticipant",
       "PlaySession",
       "Review",
       "GameTag",
       "Tag",
       "Game",
       "User"
     RESTART IDENTITY CASCADE`,
  );
}
