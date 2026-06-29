import {
  ValidationPipe,
  VersioningType,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../src/prisma/prisma.service';
import { AppModule } from '../../src/app.module';

export interface TestApp {
  app: INestApplication;
  prisma: PrismaService;
  close: () => Promise<void>;
}

/**
 * Prefixa rotas com /v1. Quando v2 entrar em cena, basta criar `v2()`
 * pros novos specs — v1 continua existindo intacto em /v1.
 */
export const v1 = (path: string): string =>
  `/v1${path.startsWith('/') ? path : `/${path}`}`;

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
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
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
