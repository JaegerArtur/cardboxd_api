import { config as loadEnv } from 'dotenv';
import { resolve } from 'node:path';

// Carrega .env de raiz e troca DATABASE_URL pela TEST_DATABASE_URL.
// Tudo isso ANTES de qualquer import que use env vars (PrismaService, etc.).
loadEnv({ path: resolve(__dirname, '..', '.env') });

if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    'TEST_DATABASE_URL não definido no .env — testes e2e precisam de um BD isolado',
  );
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
