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
scripts/
└── with-test-db.js            # roda `npx prisma <args>` contra TEST_DATABASE_URL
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

API sobe em `http://localhost:8080` (porta configurável via `PORT` no `.env`).
Ao subir, os logs mostram:

```
[Bootstrap] API (v1) rodando em:
[Bootstrap]   - http://localhost:8080/v1
[Bootstrap]   - http://0.0.0.0:8080/v1
[Bootstrap] Swagger docs:
[Bootstrap]   - http://localhost:8080/docs
```

### Swagger / OpenAPI

Documentação interativa em **`http://localhost:8080/docs`**:

- Agrupada por tags (`auth`, `users`).
- DTOs documentados automaticamente — o plugin do `@nestjs/swagger` no `nest-cli.json` lê os decorators de `class-validator` e gera o schema sem precisar adicionar `@ApiProperty` em cada campo.
- Botão **"Authorize"** no canto superior direito: cole o `accessToken` retornado pelo `/auth/login` pra testar rotas protegidas direto pela UI.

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
| POST | `/v1/auth/register` | sim | `{email, username, password, displayName}` | `{accessToken, refreshToken, tokenType, expiresIn}` |
| POST | `/v1/auth/login` | sim | `{email, password}` | mesmo do register |
| POST | `/v1/auth/refresh` | sim | `{refreshToken}` | novos tokens |
| POST | `/v1/auth/logout` | não | — | 204 (stateless: cliente descarta tokens) |

### Users

| Método | Rota | Body | Retorno |
|---|---|---|---|
| GET | `/v1/users/me` | — | user autenticado (sem `passwordHash`) |
| PATCH | `/v1/users/me` | `{displayName?, bio?, avatarUrl?}` | user atualizado |
| DELETE | `/v1/users/me` | — | 204 (soft delete — seta `deletedAt`) |

### Health

| Método | Rota | Versionamento | Retorno |
|---|---|---|---|
| GET | `/health` | **neutro** (sem `/v1`) | `{ status: 'ok' }` — útil pra load balancer / k8s probes |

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

Com o servidor rodando em `localhost:8080`:

```bash
# 1. Register
TOKENS=$(curl -s -X POST http://localhost:8080/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"a@a.com","username":"alice","password":"password123","displayName":"Alice"}')
ACCESS=$(echo $TOKENS | jq -r .accessToken)

# 2. /users/me (autenticado)
curl -s http://localhost:8080/v1/users/me -H "Authorization: Bearer $ACCESS" | jq

# 3. Atualizar bio
curl -s -X PATCH http://localhost:8080/v1/users/me \
  -H "Authorization: Bearer $ACCESS" -H 'Content-Type: application/json' \
  -d '{"bio":"amo jogos"}' | jq

# 4. Soft delete
curl -i -X DELETE http://localhost:8080/v1/users/me -H "Authorization: Bearer $ACCESS"
```

## Inspecionar o banco — Prisma Studio

```bash
npm run db:studio          # BD dev (cardboxd) — porta 5555
npm run db:studio:test     # BD de teste (cardboxd_test) — porta livre
```

Pra rodar os dois ao mesmo tempo, mude a porta de um:

```bash
npm run db:studio:test -- -p 5556
```

> **Nota sobre o BD de teste após `npm run test:e2e`:** cada teste roda `truncateAll` no `beforeEach`, então o BD termina (quase) vazio dependendo de qual suite rodar por último. Se quiser inspecionar dados de uma suite específica, isole:
>
> ```bash
> npm run test:e2e -- --testPathPatterns auth
> npm run db:studio:test
> ```
>
> O último teste da suite deixa seus dados pra você ver no Studio.

## Scripts npm — referência rápida

| Script | O que faz |
|---|---|
| `npm run start:dev` | sobe a API em modo watch |
| `npm run build` / `start:prod` | build pra `dist/` e roda o build |
| `npm run test:e2e` | testes e2e contra `cardboxd_test` |
| `npm run db:migrate` / `:test` | aplica migrations no BD dev / de teste |
| `npm run db:studio` / `:test` | abre Prisma Studio no BD dev / de teste |
| `npm run lint` | eslint --fix em `src/` e `test/` |
| `npm run format` | prettier em `src/` e `test/` |

Os scripts `:test` usam o helper `scripts/with-test-db.js`, que carrega o `.env`, troca `DATABASE_URL` por `TEST_DATABASE_URL` e dispara o comando do Prisma com `spawn` (herda IO direto, sem buffering quebrado pra processos longos como o Studio).

## Versionamento

A API usa **URI versioning** do NestJS — todas as rotas vivem sob `/v{N}`. Por padrão, controllers entram em **v1** sem precisar de configuração adicional (`enableVersioning({ defaultVersion: '1' })` no `main.ts`).

### Como evoluir pra v2

Quando uma rota precisar mudar de forma breaking:

1. **Crie um controller paralelo** com `@Controller({ path: 'auth', version: '2' })`. Ele responde em `/v2/auth/...`. O v1 fica intacto.
2. **V1 e V2 coexistem** — clientes antigos continuam usando `/v1`, novos clientes migram pra `/v2` no ritmo deles.
3. **Aposente v1 quando a base de clientes migrar** — basta apagar os controllers v1 + os specs v1.

> **Nos testes** os paths são gerados com o helper `v1()` de `test/helpers/app.ts` (ex: `v1('/auth/register')` → `/v1/auth/register`). Quando v2 chegar, é só criar um helper `v2()` análogo.

### Health check fora do versionamento

`GET /health` usa `@Controller({ path: 'health', version: VERSION_NEUTRAL })` — fica acessível em `/health` direto, sem `/v1`. Faz sentido pra load balancers e probes do k8s, que não devem conhecer a versão da API.

## Decisões de design

- **Soft delete** em entidades de domínio (`deletedAt`) — preserva histórico, não dispara `Cascade` de FKs.
- **Refresh token stateless** — sem persistência. Logout é client-side. Janela máxima de comprometimento: 15min (TTL do access).
- **JwtAuthGuard global** com `@Public()` opt-out — fail-safe (esquecer o decorator deixa a rota fechada, não aberta).
- **Soft fail no AuditService** — falha de auditoria nunca derruba a request principal (try/catch + Logger.warn).
- **`passwordHash` excluído explicitamente** em `toUserResponse()` — campos novos no schema não vazam por padrão.
- **CLS via `nestjs-cls`** — escala pra próximos módulos (reviews, lists, comments) sem mudar assinaturas dos services.
