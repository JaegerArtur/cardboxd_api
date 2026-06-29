# Documentação do cardboxd_api

Este repositório é o **backend** do CardBoxd. A documentação de **produto** (PRD,
Specs, ADRs, Design Doc, Plan) é compartilhada e mantida no repositório irmão
`cardboxd-web`, para não duplicar.

## Aqui (backend)
- [`../agent.md`](../agent.md) — contexto global do backend para o agente de IA.
- [STRUCTURE.md](./STRUCTURE.md) — o que cada arquivo/pasta da API faz.
- [`../rules/backend-rules.md`](../rules/backend-rules.md) — convenções do backend.
- [`../rules/architecture-rules.md`](../rules/architecture-rules.md) — regras gerais.

## No repositório web (`../cardboxd-web/docs/`)
- `prd/PRD-cardboxd.md` — problema, público, funcionalidades, fluxos.
- `specs/` — SPEC-0001 a 0005 (auth, catálogo, reviews, partidas, social).
- `adr/` — ADR-0001 a 0005 (arquitetura, stacks, JWT, soft delete/auditoria).
- `design/DESIGN-cardboxd.md` — desenho técnico (inclui os endpoints da API).
- `plans/PLAN-mvp.md` — checklist de execução do MVP.

> A API é documentada também em tempo de execução via **Swagger** em `/docs`.
