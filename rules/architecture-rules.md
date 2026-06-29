# Regras de Arquitetura — CardBoxd (recorte backend)

Regras gerais do produto. A versão canônica vive no repositório web em
`../cardboxd-web/rules/architecture-rules.md`; este recorte reforça o que afeta a API.

- **Separação cliente-servidor.** A API não conhece o frontend; expõe um contrato
  HTTP/JSON versionado (`/v1`) consumido pelo `cardboxd-web`. (ADR-0001)
- **Documentação antes do código.** Nenhuma feature começa pela implementação. Fluxo:
  PRD → Spec → ADR/Design → Plan → código → validação.
- **Idioma.** Documentação em português (pt-BR); código (identificadores, rotas) em
  inglês.
- **Toda decisão arquitetural relevante vira um ADR** em `../cardboxd-web/docs/adr/`.
- **Segurança por padrão:** autenticação obrigatória, senhas com hash, dados sensíveis
  nunca retornados, operações de escrita auditadas.
