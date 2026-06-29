import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

const API_VERSION = '1';
const SWAGGER_PATH = 'docs';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: process.env.CORS_ORIGIN?.split(',').map((s) => s.trim()) ?? [
      'http://localhost:5173',
    ],
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: API_VERSION,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('CardBoxd API')
    .setDescription('Letterboxd-style API para jogos de tabuleiro e cartas')
    .setVersion('0.0.1')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(SWAGGER_PATH, app, document);

  const port = Number(process.env.PORT ?? 8080);
  await app.listen(port, '0.0.0.0');

  const logger = new Logger('Bootstrap');
  logger.log(`API (v${API_VERSION}) rodando em:`);
  logger.log(`  - http://localhost:${port}/v${API_VERSION}`);
  logger.log(`  - http://0.0.0.0:${port}/v${API_VERSION}`);
  logger.log(`Swagger docs:`);
  logger.log(`  - http://localhost:${port}/${SWAGGER_PATH}`);
}
void bootstrap();
