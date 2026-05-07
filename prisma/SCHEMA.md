# Schema do banco — CardBoxd

Este documento explica cada tabela e coluna do `schema.prisma`. O app é um "Letterboxd" para jogos de tabuleiro e cartas, com reviews, logs de partidas, listas, social e auditoria.

---

## Conceitos que aparecem repetidamente

Antes das tabelas, alguns padrões usados em quase todas:

- **`@id`** — chave primária da tabela. Usei `uuid()` em vez de auto-incremento porque UUIDs não são adivinháveis e não vazam contagem de registros.
- **`@db.Uuid`** — tipo nativo do Postgres pra UUID (mais eficiente que armazenar como string).
- **`@unique`** — não pode haver valor duplicado nessa coluna.
- **`@default(now())`** — preenche automaticamente com a hora atual ao inserir.
- **`@updatedAt`** — atualiza sozinho toda vez que o registro mudar.
- **`?` no fim do tipo** (ex: `String?`) — nullable, pode ficar vazio.
- **Soft delete** — `deletedAt` em vez de `DELETE` real. O registro fica no banco com `deletedAt = data`. Em queries normais filtra-se `WHERE deletedAt IS NULL`. Não perde histórico.
- **Índice (`@@index`)** — acelera queries que filtram/ordenam por aquelas colunas. Custa espaço e escrita, mas vale a pena pra filtros frequentes.
- **Relação** — `userId` é a coluna de FK (foreign key). O campo `user User @relation(...)` é só pra navegar via Prisma — não vira coluna no banco.
- **`onDelete: Cascade`** — se o pai for deletado, filhos vão junto.
- **`onDelete: SetNull`** — filho fica órfão (FK vira null), preserva histórico.

---

## Enums (catálogos fixos)

```prisma
enum GameType          { BOARDGAME, CARDGAME }
enum AuditAction       { CREATE, UPDATE, DELETE }
enum LikeTargetType    { REVIEW, LIST, COMMENT }
enum CommentTargetType { REVIEW, LIST }
```

Enum é melhor que string solta porque o banco força que só esses valores entrem — impossível ter typo tipo `"booardgame"`.

---

## 1. `User` — quem usa o app

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador único |
| `email` | String unique | login + contato. Único — não pode haver 2 contas com mesmo email |
| `username` | String unique | handle público (`@miguel`). Aparece em URLs e menções |
| `passwordHash` | String | senha **com hash** (bcrypt/argon2). Nunca armazene senha em texto |
| `displayName` | String | nome exibido (com espaços, acentos). Diferente do username |
| `bio` | String? | bio livre do perfil |
| `avatarUrl` | String? | URL da foto de perfil |
| `createdAt` / `updatedAt` / `deletedAt` | DateTime | timestamps padrão |

**Relações reversas** (não viram colunas, são navegação Prisma): `reviews`, `playSessions`, `playParticipations`, `lists`, `likes`, `comments`, `following`, `followers`, `auditLogs`.

**Índice:** `[deletedAt]` acelera filtrar usuários ativos.

---

## 2. `Game` — catálogo unificado de jogos

Boardgames e cardgames numa tabela só, diferenciados pelo enum `type`. Mais simples que duas tabelas separadas.

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `title` | String | nome (ex: "Catan", "Magic: Gathering") |
| `type` | GameType | BOARDGAME ou CARDGAME |
| `description` | String? | sinopse |
| `coverUrl` | String? | imagem da capa |
| `releaseYear` | Int? | ano de lançamento |
| `minPlayers` | Int? | mínimo de jogadores |
| `maxPlayers` | Int? | máximo de jogadores |
| `playTimeMinutes` | Int? | duração média |
| `publisher` | String? | editora (Devir, Wizards, Galápagos…) |
| `designer` | String? | autor (Klaus Teuber, Reiner Knizia…) |
| timestamps | DateTime | padrão |

**Índices:** `[type]` (filtrar só boardgames), `[title]` (busca por nome), `[deletedAt]`.

> 💡 Quando crescer: `publisher` e `designer` viram tabelas próprias com seus IDs. Por enquanto, string solta basta.

---

## 3. `Tag` + `GameTag` — gêneros e mecânicas

Um jogo tem várias tags, e uma tag está em vários jogos. Isso é uma relação **muitos-para-muitos**, que precisa de uma tabela intermediária (`GameTag`).

### `Tag`

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `name` | String unique | nome legível ("Eurogame", "Deckbuilder") |
| `slug` | String unique | versão URL-friendly ("eurogame", "deckbuilder") |
| timestamps | DateTime | padrão |

### `GameTag` (tabela de junção)

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `gameId` | UUID FK | aponta pro Game |
| `tagId` | UUID FK | aponta pra Tag |
| `assignedAt` | DateTime | quando a tag foi associada |

- **PK composta** `[gameId, tagId]` garante que o mesmo par não se repete.
- **Índice em `tagId`** porque queries do tipo "todos jogos com tag X" filtram por tagId — sem índice seria scan completo da tabela.

---

## 4. `Review` — avaliações estilo Letterboxd

Uma review = nota + texto de um user sobre um game.

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `userId` | UUID FK | quem escreveu |
| `gameId` | UUID FK | qual jogo |
| `rating` | Int (0–10) | nota. 0–10 representa 0–5 estrelas em meios (7 = 3.5★). Int é mais barato que decimal e indexa melhor |
| `content` | String? | texto da review (opcional — pode ter só nota) |
| timestamps | DateTime | padrão |

**Sem unique** em `(userId, gameId)` — propositalmente. No Letterboxd você pode reviewar o mesmo filme várias vezes em momentos diferentes.

**Índices:**
- `[gameId, createdAt]` → "últimas reviews do jogo X"
- `[userId, createdAt]` → "reviews mais recentes do user Y"
- `[deletedAt]`

---

## 5. `PlaySession` + `PlaySessionParticipant` — diário de partidas

Letterboxd separa "review" de "watched log". Aqui é a mesma ideia: você pode logar que jogou Catan ontem mesmo sem reviewar.

### `PlaySession`

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `userId` | UUID FK | dono do log (quem registrou) |
| `gameId` | UUID FK | jogo |
| `playedAt` | DateTime | quando foi a partida |
| `durationMinutes` | Int? | duração real (pode diferir da média do Game) |
| `notes` | String? | comentários da partida |
| timestamps | DateTime | padrão |

**Índices:** `[userId, playedAt]` (histórico do user), `[gameId, playedAt]` (histórico do jogo).

### `PlaySessionParticipant` — quem jogou nessa partida

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `sessionId` | UUID FK | qual partida |
| `userId` | UUID? FK | user real do app, **nullable** — pode ser não-cadastrado |
| `displayName` | String | nome exibido. Se userId for null, é o nome do não-user ("Tia Joana"). Se tiver userId, redundante mas evita JOIN |
| `score` | Int? | pontuação |
| `isWinner` | Boolean | ganhou? |

**Por que `userId` é opcional?** Você joga com gente que não usa o app. Sem isso seria obrigado a só logar partidas com users cadastrados.

**`onDelete: SetNull` em userId** → se o user for deletado, o histórico da partida não some, só perde a referência.

---

## 6. `GameList` + `GameListItem` — listas customizadas

"Top 10 jogos família", "Quero comprar", "Já joguei"…

### `GameList`

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `userId` | UUID FK | dono |
| `title` | String | nome da lista |
| `description` | String? | descrição |
| `isRanked` | Boolean | é ordenada? Top 10 sim, "Já joguei" não |
| `isPublic` | Boolean | aparece pra outros users? |
| timestamps | DateTime | padrão |

### `GameListItem`

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `listId` | UUID FK | qual lista |
| `gameId` | UUID FK | qual jogo |
| `position` | Int? | ordem (só faz sentido se `isRanked = true`) |
| `note` | String? | comentário curto |
| `createdAt` | DateTime | quando foi adicionado |

**`@@unique([listId, gameId])`** → mesmo jogo não pode estar 2x na mesma lista.

---

## 7. `Follow` — quem segue quem

Self-relation: a tabela `Follow` referencia `User` duas vezes (follower e following).

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `followerId` | UUID FK | quem está seguindo |
| `followingId` | UUID FK | quem está sendo seguido |
| `createdAt` | DateTime | quando começou a seguir |

- **PK composta** `[followerId, followingId]` evita follow duplicado.
- **Índice em `followingId`** acelera "quem segue o user X" (listar followers).

> O Prisma exige nomes pras duas relações: `"UserFollowing"` (lado de quem segue) e `"UserFollowers"` (lado de quem é seguido). Em `User` aparecem como `following Follow[]` e `followers Follow[]`.

---

## 8. `Like` — curtidas polimórficas

Uma curtida pode ser em review, lista ou comentário. Em vez de criar 3 tabelas (`ReviewLike`, `ListLike`, `CommentLike`), usei uma só com **enum + targetId**.

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `userId` | UUID FK | quem curtiu |
| `targetType` | LikeTargetType | tipo do alvo (REVIEW / LIST / COMMENT) |
| `targetId` | UUID | id do alvo (sem FK direta — depende do targetType) |
| `createdAt` | DateTime | quando |

- **`@@unique([userId, targetType, targetId])`** → user não pode curtir o mesmo alvo duas vezes.
- **Índice em `[targetType, targetId]`** → contar/listar likes de um alvo é rápido.

**Trade-off:** sem FK direta no `targetId`, o banco não garante que o alvo existe. A integridade vira responsabilidade da camada de serviço (NestJS). Em troca: tabela única, fácil de estender (basta adicionar um valor no enum pra suportar curtir um novo tipo de coisa).

---

## 9. `Comment` — comentários (com threading)

Mesmo padrão polimórfico do Like, mais self-relation pra respostas aninhadas.

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `userId` | UUID FK | autor |
| `targetType` | CommentTargetType | REVIEW ou LIST |
| `targetId` | UUID | id do alvo |
| `content` | String | texto |
| `parentCommentId` | UUID? | se for resposta, aponta pro comentário-pai. Null = comentário raiz |
| timestamps | DateTime | padrão |

- **Self-relation** `parent` / `replies` permite árvore de respostas.
- **`onDelete: SetNull` no parent** → se o pai for deletado, filhas viram comentários soltos (não somem junto).
- **Índices:** `[targetType, targetId, createdAt]` (lista por alvo cronologicamente), `[userId, createdAt]` (histórico do user), `[parentCommentId]` (buscar respostas), `[deletedAt]`.

---

## 10. `AuditLog` — histórico de mudanças

Toda mudança sensível (CRUD em entidades importantes) gera um registro aqui. Imutável — não tem `updatedAt` nem `deletedAt`.

| Coluna | Tipo | Pra que serve |
|---|---|---|
| `id` | UUID PK | identificador |
| `userId` | UUID? FK | quem fez a ação. Null se for ação de sistema (job automático) |
| `action` | AuditAction | CREATE / UPDATE / DELETE |
| `entity` | String | nome da tabela afetada (ex: `"Review"`, `"User"`) |
| `entityId` | String | id do registro afetado |
| `before` | Json? | estado anterior (em UPDATE/DELETE) |
| `after` | Json? | estado novo (em CREATE/UPDATE) |
| `ip` | String? | IP de quem fez a ação |
| `userAgent` | String? | navegador/cliente |
| `createdAt` | DateTime | quando |

**Como popular:** geralmente um interceptor/middleware no NestJS escreve aqui depois de cada mutação. Não é o caso ainda — fica pra próxima etapa.

**Índices:**
- `[entity, entityId]` → "todo o histórico do registro X"
- `[userId, createdAt]` → "tudo que o user Y fez"
- `[createdAt]` → varredura cronológica geral

---

## Mapa de relações (resumo visual)

```
User ─┬─< Review >─┬─ Game
      ├─< PlaySession >─ Game
      │       └─< PlaySessionParticipant >─ User?
      ├─< GameList >─< GameListItem >─ Game
      ├─< Follow >─ User              (self-relation)
      ├─< Like >          → REVIEW | LIST | COMMENT (polimórfico)
      ├─< Comment >       → REVIEW | LIST           (polimórfico, threaded)
      └─< AuditLog >

Game ─< GameTag >─ Tag
```

Legenda: `A ─< B` = um A tem muitos B (1:N). Tabelas no meio (`GameTag`, `GameListItem`, `Follow`) são junções de muitos-para-muitos.

---

## Decisões de design (resumo)

1. **UUID em todos os PKs** — não vaza contagem, tranquilo pra expor em URLs.
2. **Soft delete** com `deletedAt` em tabelas de domínio — preserva histórico. Filtro fica na camada de serviço (Prisma não tem soft delete nativo).
3. **Game unificado** com enum `type` — evita duplicar lógica entre boardgame/cardgame.
4. **Rating em Int 0–10** — representa 0–5 estrelas em meios sem dor de ponto-flutuante.
5. **Likes/Comments polimórficos** — uma tabela só, mais enxuta. Custo: integridade do `targetId` é da aplicação.
6. **Auditoria dupla** — timestamps em todas as tabelas + `AuditLog` pra histórico detalhado de mudanças.
