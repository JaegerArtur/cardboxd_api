# Estrutura do cardboxd_api — o que cada arquivo/pasta faz

Mapa comentado do backend. A árvore omite `node_modules/`, `dist/`, `.git/` e o
cliente Prisma gerado em `generated/`.

```
cardboxd_api/
├── src/                  Código-fonte da aplicação
├── prisma/               Schema do banco, migrações e documentação do schema
├── test/                 Testes end-to-end (e2e) e helpers
├── scripts/              Scripts utilitários de desenvolvimento
├── agent.md              Contexto global para o agente de IA
├── rules/                Regras de arquitetura e backend
└── docs/                 Documentação (este arquivo)
```

---

## Raiz do projeto (arquivos de configuração)

| Arquivo | Função |
|---|---|
| `package.json` | Dependências e scripts (`start:dev`, `db:migrate`, `test`, etc.). |
| `package-lock.json` | Trava as versões exatas das dependências. |
| `nest-cli.json` | Configuração da CLI do NestJS (build, assets, entry point). |
| `tsconfig.json` | Configuração base do TypeScript. |
| `tsconfig.build.json` | Ajustes de TS específicos do build de produção (exclui testes). |
| `eslint.config.mjs` | Regras de lint (flat config). |
| `.prettierrc` | Formatação de código. |
| `prisma.config.ts` | Configuração da CLI do Prisma (aponta schema, migrações). |
| `.env` | Variáveis de ambiente reais (NÃO versionar segredos). |
| `.env.example` | Modelo das variáveis esperadas, para outros devs copiarem. |
| `.gitignore` | Arquivos/pastas ignorados pelo git. |
| `README.md` | Instruções gerais do repositório. |
| `.claude/settings.local.json` | Configurações locais do Claude Code. |

### Variáveis de ambiente (`.env` / `.env.example`)
- `DATABASE_URL`, `TEST_DATABASE_URL` — conexões PostgreSQL (produção/dev e testes).
- `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN` (15m) — token de acesso.
- `JWT_REFRESH_SECRET`, `JWT_REFRESH_EXPIRES_IN` (7d) — token de renovação.
- `CORS_ORIGIN` — origens permitidas (default `http://localhost:5173`).
- `PORT` — porta da API (default `8080`).

---

## `src/` — código da aplicação

### Arquivos de entrada

| Arquivo | Função |
|---|---|
| `src/main.ts` | **Ponto de entrada.** Cria a app Nest, habilita CORS, registra o `ValidationPipe` global (whitelist — rejeita campos não previstos), ativa versionamento por URI (`/v1`), configura o Swagger em `/docs` e sobe o servidor na porta 8080. |
| `src/app.module.ts` | **Módulo raiz.** Importa todos os módulos (Config, CLS, Prisma, Audit, Users, Auth) e registra o `JwtAuthGuard` como **guard global** (`APP_GUARD`) — tudo exige autenticação por padrão. Configura o CLS para capturar IP e user-agent de cada request. |
| `src/app.controller.ts` | Controller mínimo com o **health check** `GET /health` (rota pública, sem versão). |

### `src/common/` — utilitários transversais

Código reutilizado por vários módulos, sem regra de negócio própria.

| Arquivo | Função |
|---|---|
| `common/cls/cls-keys.ts` | Constantes das chaves usadas no CLS: `userId`, `ip`, `userAgent`. Centraliza os nomes para evitar strings soltas. |
| `common/decorators/public.decorator.ts` | Decorator `@Public()` que marca uma rota como **livre do guard global** de autenticação (usado em register/login/refresh/health). |
| `common/decorators/current-user.decorator.ts` | Decorator `@CurrentUser()` que injeta no controller o usuário autenticado (extraído do request pela strategy JWT). |
| `common/types/request-user.type.ts` | Tipo TypeScript que descreve o formato do usuário anexado ao request. |

### `src/prisma/` — acesso ao banco

| Arquivo | Função |
|---|---|
| `prisma/prisma.service.ts` | Serviço que instancia e conecta o cliente Prisma ao PostgreSQL (via `DATABASE_URL`). É injetado nos services para consultar o banco. Faz o papel de "repositório". |
| `prisma/prisma.module.ts` | Módulo que disponibiliza o `PrismaService` para os demais módulos. |

### `src/modules/` — domínios da aplicação

Cada subpasta é uma **feature**, no padrão NestJS: `controller` (HTTP) + `service`
(regra de negócio) + `module` (liga as peças) + `dto/` (formato/validação de
entrada e saída).

#### `modules/auth/` — autenticação
| Arquivo | Função |
|---|---|
| `auth.controller.ts` | Endpoints `POST /v1/auth/register`, `/login`, `/refresh` (públicos) e `/logout` (autenticado). |
| `auth.service.ts` | Regra de negócio: valida credenciais com **argon2**, gera os pares de tokens JWT (access + refresh). |
| `auth.module.ts` | Configura o módulo, importa o `JwtModule` e expõe o service. |
| `dto/login.dto.ts` | Valida o corpo do login (e-mail + senha). |
| `dto/refresh-token.dto.ts` | Valida o corpo do refresh (refresh token). |
| `dto/token-response.dto.ts` | Formato da resposta de tokens devolvida ao cliente. |
| `guards/jwt-auth.guard.ts` | **Guard** que protege as rotas; respeita o `@Public()`. Registrado globalmente no `app.module.ts`. |
| `strategies/jwt.strategy.ts` | Estratégia Passport-JWT: extrai o token do header `Authorization`, valida assinatura/expiração e grava o `userId` no CLS. |

#### `modules/users/` — usuários
| Arquivo | Função |
|---|---|
| `users.controller.ts` | Endpoints `GET/PATCH/DELETE /v1/users/me` (perfil do usuário logado). |
| `users.service.ts` | Regra de negócio: criar usuário (hash de senha), ler, atualizar e fazer **soft delete** da conta; dispara auditoria. |
| `users.module.ts` | Liga controller, service e dependências. |
| `dto/register-user.dto.ts` | Valida o cadastro (e-mail, username, senha). |
| `dto/update-user.dto.ts` | Valida a atualização de perfil (displayName, bio, avatarUrl). |
| `dto/user-response.dto.ts` | Formata a resposta e **remove o `passwordHash`** — garante que a senha nunca vaze. |

#### `modules/audit/` — auditoria
| Arquivo | Função |
|---|---|
| `audit.service.ts` | Grava registros de `AuditLog` (ação CREATE/UPDATE/DELETE, entidade, estado antes/depois, e usuário/IP/user-agent obtidos do CLS). Falhas de log não derrubam a operação principal. |
| `audit.module.ts` | Disponibiliza o `AuditService` para outros módulos. |

---

## `prisma/` — banco de dados

| Caminho | Função |
|---|---|
| `prisma/schema.prisma` | **Definição do banco.** Todas as entidades, relações e enums do domínio: `User`, `Game`, `Tag`/`GameTag`, `Review`, `PlaySession`/`PlaySessionParticipant`, `GameList`/`GameListItem`, `Follow`, `Like`, `Comment`, `AuditLog`. |
| `prisma/SCHEMA.md` | Documentação em texto do schema (explica entidades e decisões de modelagem). |
| `prisma/migrations/20260515124922_init_bd/migration.sql` | SQL da migração inicial que cria as tabelas. |
| `prisma/migrations/migration_lock.toml` | Trava o provider de banco usado nas migrações. |

> O cliente Prisma é gerado em `generated/prisma/` (fora do `node_modules`) e é
> importado pelos services; não é editado à mão.

---

## `test/` — testes end-to-end

| Arquivo | Função |
|---|---|
| `test/app.e2e-spec.ts` | Testa o health check e o boot da aplicação. |
| `test/auth.e2e-spec.ts` | Testa o fluxo de autenticação (register/login/refresh/logout). |
| `test/users.e2e-spec.ts` | Testa os endpoints de perfil (`/me`). |
| `test/helpers/app.ts` | Helper que monta uma instância da app para os testes. |
| `test/setup.ts` | Configuração executada antes dos testes (ambiente, banco de teste). |
| `test/jest-e2e.json` | Configuração do Jest para a suíte e2e. |

---

## `scripts/`

| Arquivo | Função |
|---|---|
| `scripts/with-test-db.js` | Roda comandos Prisma apontando para `TEST_DATABASE_URL`, isolando o banco de teste do banco de desenvolvimento. |

---

## `rules/` e `docs/` (documentação AI-First)

| Caminho | Função |
|---|---|
| `agent.md` | Contexto global do backend para o agente de IA. |
| `rules/backend-rules.md` | Convenções do backend (validação, auth, soft delete, etc.). |
| `rules/architecture-rules.md` | Regras gerais do produto (apontam para o repositório web). |
| `docs/STRUCTURE.md` | Este documento. |
| `docs/README.md` | Índice da documentação e links para a doc de produto no `cardboxd-web`. |
