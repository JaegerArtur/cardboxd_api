# agent.md — cardboxd_api (backend)

> Documento lido pelo agente de IA em toda sessão de desenvolvimento do backend.
> A documentação de **produto** (PRD, Specs, ADRs, Design) é compartilhada e vive no
> repositório irmão `cardboxd-web` (`../cardboxd-web/docs/`).

## O que é

`cardboxd_api` é a **API HTTP** do CardBoxd — um diário e catálogo social de jogos de
tabuleiro e de cartas (conceito Letterboxd para board/card games). Serve dados e
autenticação para o frontend `cardboxd-web`.

## Stack

- **TypeScript** + **NestJS** (modular por feature).
- **Prisma** ORM sobre **PostgreSQL**.
- Autenticação **JWT** (access + refresh), senhas com **argon2**.
- Validação por DTOs (`class-validator`), documentação **Swagger** em `/docs`.
- Contexto de request via **nestjs-cls** para auditoria automática.
- Testes com **Jest** (unitário + e2e).

> Decisões registradas em `../cardboxd-web/docs/adr/` (ADR-0002, 0004, 0005).

## Como o código está organizado

O mapa completo, arquivo por arquivo, está em [`docs/STRUCTURE.md`](./docs/STRUCTURE.md).
Resumo:

- `src/main.ts` — bootstrap (CORS, validação, versionamento `/v1`, Swagger).
- `src/app.module.ts` — módulo raiz; registra o guard global de autenticação e o CLS.
- `src/modules/<feature>/` — cada domínio com controller + service + módulo + DTOs.
- `src/common/` — utilitários transversais (decorators, CLS, tipos).
- `src/prisma/` — serviço de acesso ao banco.
- `prisma/` — schema, migrações e doc do schema.
- `test/` — testes e2e e helpers.

## Estado atual

- **Pronto:** autenticação (register/login/refresh/logout), perfil (`/me`), auditoria,
  health check, schema completo do domínio e testes e2e de auth/users.
- **A fazer:** API de jogos, reviews, partidas, listas e social — já modelados no
  schema, mas sem controller/service. Ver `../cardboxd-web/docs/plans/PLAN-mvp.md`.

## Regras

- `rules/backend-rules.md` — convenções do backend.
- `rules/architecture-rules.md` — regras gerais do produto.

## Comandos úteis

- `npm run start:dev` — sobe a API em modo watch (porta 8080).
- `npm run db:migrate` — aplica migrações Prisma.
- `npm run db:studio` — abre o Prisma Studio.
- `npm test` / `npm run test:e2e` — testes.
