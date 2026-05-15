// Roda `npx prisma <args>` apontando pro BD de teste.
// Uso: node -r dotenv/config scripts/with-test-db.js <prisma args> dotenv_config_path=.env
// Ex.:  node -r dotenv/config scripts/with-test-db.js studio dotenv_config_path=.env

'use strict';

const { spawn } = require('node:child_process');

if (!process.env.TEST_DATABASE_URL) {
  console.error(
    'TEST_DATABASE_URL não definido no .env — não dá pra apontar pro BD de teste',
  );
  process.exit(1);
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

// Filtra argumentos do dotenv (dotenv_config_*) que não devem ir pro prisma
const prismaArgs = process.argv.slice(2).filter((a) => !a.startsWith('dotenv_'));

const child = spawn('npx', ['prisma', ...prismaArgs], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});

// Encaminha sinais (Ctrl+C, etc.) pro filho — pra fechar o Studio limpo
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => child.kill(sig));
}
