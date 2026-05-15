# CardBoxd API

API estilo Letterboxd para jogos de tabuleiro e cartas. NestJS 11 + Prisma 7 + PostgreSQL.

## Stack

- **NestJS 11** — framework Node.js
- **Prisma 7** — ORM com adapter `@prisma/adapter-pg`
- **PostgreSQL 16** — banco
- **JWT** stateless (access 15min + refresh 7d) com `argon2` pra hash de senha
- **`nestjs-cls`** (AsyncLocalStorage) — propaga `userId/ip/userAgent` da request até o `AuditService` sem poluir assinaturas

## Estrutura

```
src/
├── common/                    # decorators (@Public, @CurrentUser), tipos, CLS keys
├── prisma/                    # PrismaService global (adapter-pg)
├── modules/
│   ├── audit/                 # AuditService global — log() lê contexto do CLS
│   ├── auth/                  # JWT, JwtStrategy, JwtAuthGuard global, /auth/*
│   └── users/                 # /users/me CRUD com soft delete
├── app.module.ts              # ConfigModule + ClsModule + APP_GUARD
└── main.ts                    # ValidationPipe global
prisma/
├── schema.prisma              # generator com moduleFormat="cjs"
├── SCHEMA.md                  # docs detalhada de cada tabela
└── migrations/
test/
├── helpers/app.ts             # createTestApp + truncateAll
├── setup.ts                   # carrega .env e troca DATABASE_URL → TEST_DATABASE_URL
├── jest-e2e.json              # config jest com moduleNameMapper pra .js → .ts
├── app.e2e-spec.ts
├── auth.e2e-spec.ts
└── users.e2e-spec.ts
```

## Setup inicial

### 1. Dependências

```bash
npm install
```

O `postinstall` já roda `prisma generate`.

### 2. PostgreSQL local

Garanta que o Postgres está rodando em `localhost:5432`. Crie os 2 databases (dev e teste):

```bash
sudo -u postgres psql -c "CREATE DATABASE cardboxd;"
sudo -u postgres psql -c "CREATE DATABASE cardboxd_test;"
```

### 3. Variáveis de ambiente

Copie o template e edite com seus valores:

```bash
cp .env.example .env
```

Gere os secrets JWT:

```bash
openssl rand -hex 32   # JWT_ACCESS_SECRET
openssl rand -hex 32   # JWT_REFRESH_SECRET
```

`.env` final tem:
```
DATABASE_URL="postgresql://postgres:<senha>@localhost:5432/cardboxd?schema=public"
TEST_DATABASE_URL="postgresql://postgres:<senha>@localhost:5432/cardboxd_test?schema=public"
JWT_ACCESS_SECRET="..."
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_SECRET="..."
JWT_REFRESH_EXPIRES_IN="7d"
```

### 4. Aplicar migrations

```bash
npm run db:migrate         # cria tabelas no cardboxd
npm run db:migrate:test    # cria tabelas no cardboxd_test
```

## Rodando

```bash
npm run start:dev          # com watch
npm run start              # sem watch
npm run build              # build pra dist/
npm run start:prod         # roda o build
```

API sobe em `http://localhost:3000`.

## Testes

Os testes e2e usam **`cardboxd_test`** (separado do BD de dev). Cada teste trunca todas as tabelas antes de rodar via `truncateAll()`.

```bash
npm run test:e2e           # todos os e2e
npm run test               # unit tests (rootDir = src/)
npm run test:cov           # com cobertura
```

> Os testes rodam em série (`maxWorkers: 1`) pra evitar conflito no banco.

### Pré-requisitos pra rodar `test:e2e`

1. Postgres rodando.
2. `cardboxd_test` existe.
3. `npm run db:migrate:test` aplicado.
4. `TEST_DATABASE_URL` no `.env`.

Se algum desses faltar, o teste falha cedo com mensagem explicativa.

## Endpoints atuais

Todas as rotas exigem JWT no header `Authorization: Bearer <token>`, exceto as marcadas com **`@Public()`**.

### Auth

| Método | Rota | Público | Body | Retorno |
|---|---|---|---|---|
| POST | `/auth/register` | sim | `{email, username, password, displayName}` | `{accessToken, refreshToken, tokenType, expiresIn}` |
| POST | `/auth/login` | sim | `{email, password}` | mesmo do register |
| POST | `/auth/refresh` | sim | `{refreshToken}` | novos tokens |
| POST | `/auth/logout` | não | — | 204 (stateless: cliente descarta tokens) |

### Users

| Método | Rota | Body | Retorno |
|---|---|---|---|
| GET | `/users/me` | — | user autenticado (sem `passwordHash`) |
| PATCH | `/users/me` | `{displayName?, bio?, avatarUrl?}` | user atualizado |
| DELETE | `/users/me` | — | 204 (soft delete — seta `deletedAt`) |

## Auditoria automática

Toda mutação em `User` (CREATE/UPDATE/DELETE) cria uma linha em `AuditLog` com:
- `userId` — autor da ação (próprio user no register, autenticado nas demais)
- `ip` e `userAgent` — extraídos do request via CLS
- `before` / `after` — snapshot JSON do estado, **sempre sem `passwordHash`**

Para checar manualmente:

```sql
SELECT action, entity, "entityId", "userId", ip, "userAgent", "createdAt"
FROM "AuditLog"
ORDER BY "createdAt" DESC
LIMIT 20;
```

## Smoke test manual

Com o servidor rodando em `localhost:3000`:

```bash
# 1. Register
TOKENS=$(curl -s -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"a@a.com","username":"alice","password":"password123","displayName":"Alice"}')
ACCESS=$(echo $TOKENS | jq -r .accessToken)

# 2. /users/me (autenticado)
curl -s http://localhost:3000/users/me -H "Authorization: Bearer $ACCESS" | jq

# 3. Atualizar bio
curl -s -X PATCH http://localhost:3000/users/me \
  -H "Authorization: Bearer $ACCESS" -H 'Content-Type: application/json' \
  -d '{"bio":"amo jogos"}' | jq

# 4. Soft delete
curl -i -X DELETE http://localhost:3000/users/me -H "Authorization: Bearer $ACCESS"
```

## Tooling

```bash
npm run lint               # eslint --fix em src/ e test/
npm run format             # prettier em src/ e test/
```

## Decisões de design

- **Soft delete** em entidades de domínio (`deletedAt`) — preserva histórico, não dispara `Cascade` de FKs.
- **Refresh token stateless** — sem persistência. Logout é client-side. Janela máxima de comprometimento: 15min (TTL do access).
- **JwtAuthGuard global** com `@Public()` opt-out — fail-safe (esquecer o decorator deixa a rota fechada, não aberta).
- **Soft fail no AuditService** — falha de auditoria nunca derruba a request principal (try/catch + Logger.warn).
- **`passwordHash` excluído explicitamente** em `toUserResponse()` — campos novos no schema não vazam por padrão.
- **CLS via `nestjs-cls`** — escala pra próximos módulos (reviews, lists, comments) sem mudar assinaturas dos services.
