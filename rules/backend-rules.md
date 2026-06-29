# Regras de Backend — cardboxd_api

Decisões em `../cardboxd-web/docs/adr/` (ADR-0002, 0004, 0005).

- **Organização modular por feature** (padrão NestJS): cada domínio em
  `src/modules/<feature>/` com controller + service + módulo + DTOs.
- **Validação na borda.** Toda entrada passa por DTOs validados (`class-validator`),
  com whitelist — campos não previstos são rejeitados (ver `main.ts`).
- **Autenticação por padrão.** Tudo é protegido pelo `JwtAuthGuard` global; rotas
  públicas são marcadas explicitamente com `@Public()`.
- **Senhas com argon2.** Nunca retornar `passwordHash` — usar os DTOs de resposta que
  removem campos sensíveis (ex.: `user-response.dto.ts`).
- **Soft delete + auditoria.** Não apagar fisicamente registros de domínio; filtrar
  `deletedAt` nas consultas. Operações de escrita chamam o `AuditService`.
- **Acesso a dados via `PrismaService`.** Não há camada de repositório separada.
- **Versionamento `/v1`.** Endpoints são versionados por URI; quebras de contrato
  exigem nova versão.
- **Toda nova funcionalidade tem testes** (unitário no service e/ou e2e em `test/`).
- **Novos domínios seguem o mesmo formato** de auth/users — copiar a estrutura de
  pastas como modelo.
