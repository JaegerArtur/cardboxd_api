import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { GameType } from '../generated/prisma/enums';

/**
 * Seed do catálogo de jogos (SPEC-0002).
 * Idempotente: pode rodar várias vezes — tags são "upsertadas" pelo slug e
 * jogos só são criados se ainda não existir um com o mesmo título.
 *
 * Rode com: `npm run db:seed`
 */

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL,
  }),
});

// Tags do catálogo (name + slug).
const TAGS = [
  { name: 'Estratégia', slug: 'estrategia' },
  { name: 'Cooperativo', slug: 'cooperativo' },
  { name: 'Familiar', slug: 'familiar' },
  { name: 'Party', slug: 'party' },
  { name: 'Deckbuilding', slug: 'deckbuilding' },
  { name: 'Eurogame', slug: 'eurogame' },
  { name: 'Dois jogadores', slug: 'dois-jogadores' },
  { name: 'Temático', slug: 'tematico' },
  { name: 'Abstrato', slug: 'abstrato' },
];

interface SeedGame {
  title: string;
  type: GameType;
  description: string;
  releaseYear: number;
  minPlayers: number;
  maxPlayers: number;
  playTimeMinutes: number;
  publisher: string;
  designer: string;
  tags: string[]; // slugs
}

const GAMES: SeedGame[] = [
  {
    title: 'Catan',
    type: GameType.BOARDGAME,
    description:
      'Construa estradas e vilarejos, negocie recursos e seja o primeiro a chegar a 10 pontos de vitória.',
    releaseYear: 1995,
    minPlayers: 3,
    maxPlayers: 4,
    playTimeMinutes: 90,
    publisher: 'Kosmos',
    designer: 'Klaus Teuber',
    tags: ['estrategia', 'familiar'],
  },
  {
    title: 'Carcassonne',
    type: GameType.BOARDGAME,
    description:
      'Posicione peças de paisagem e seus seguidores para dominar cidades, estradas e campos.',
    releaseYear: 2000,
    minPlayers: 2,
    maxPlayers: 5,
    playTimeMinutes: 45,
    publisher: 'Hans im Glück',
    designer: 'Klaus-Jürgen Wrede',
    tags: ['familiar', 'eurogame'],
  },
  {
    title: 'Ticket to Ride',
    type: GameType.BOARDGAME,
    description:
      'Colecione cartas de trem e conquiste rotas ferroviárias por todo o mapa.',
    releaseYear: 2004,
    minPlayers: 2,
    maxPlayers: 5,
    playTimeMinutes: 60,
    publisher: 'Days of Wonder',
    designer: 'Alan R. Moon',
    tags: ['familiar'],
  },
  {
    title: 'Pandemic',
    type: GameType.BOARDGAME,
    description:
      'Coopere com os outros jogadores para conter quatro doenças antes que o mundo seja dominado.',
    releaseYear: 2008,
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 45,
    publisher: 'Z-Man Games',
    designer: 'Matt Leacock',
    tags: ['cooperativo'],
  },
  {
    title: '7 Wonders',
    type: GameType.BOARDGAME,
    description:
      'Desenvolva uma civilização ao longo de três eras, comprando cartas em sistema de draft.',
    releaseYear: 2010,
    minPlayers: 2,
    maxPlayers: 7,
    playTimeMinutes: 30,
    publisher: 'Repos Production',
    designer: 'Antoine Bauza',
    tags: ['estrategia', 'eurogame'],
  },
  {
    title: 'Dominion',
    type: GameType.CARDGAME,
    description:
      'O clássico que popularizou o deckbuilding: compre cartas para construir o baralho mais eficiente.',
    releaseYear: 2008,
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 30,
    publisher: 'Rio Grande Games',
    designer: 'Donald X. Vaccarino',
    tags: ['deckbuilding', 'estrategia'],
  },
  {
    title: 'Wingspan',
    type: GameType.BOARDGAME,
    description:
      'Atraia aves para seus habitats em um eurogame leve sobre observação de pássaros.',
    releaseYear: 2019,
    minPlayers: 1,
    maxPlayers: 5,
    playTimeMinutes: 70,
    publisher: 'Stonemaier Games',
    designer: 'Elizabeth Hargrave',
    tags: ['estrategia', 'eurogame'],
  },
  {
    title: 'Azul',
    type: GameType.BOARDGAME,
    description:
      'Colecione azulejos coloridos para decorar as paredes do palácio real de Évora.',
    releaseYear: 2017,
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 45,
    publisher: 'Plan B Games',
    designer: 'Michael Kiesling',
    tags: ['familiar', 'abstrato'],
  },
  {
    title: 'Terraforming Mars',
    type: GameType.BOARDGAME,
    description:
      'Lidere uma corporação para tornar Marte habitável, gerenciando recursos e projetos.',
    releaseYear: 2016,
    minPlayers: 1,
    maxPlayers: 5,
    playTimeMinutes: 120,
    publisher: 'FryxGames',
    designer: 'Jacob Fryxelius',
    tags: ['estrategia'],
  },
  {
    title: 'Gloomhaven',
    type: GameType.BOARDGAME,
    description:
      'Um épico cooperativo de campanha com combate tático e narrativa ramificada.',
    releaseYear: 2017,
    minPlayers: 1,
    maxPlayers: 4,
    playTimeMinutes: 120,
    publisher: 'Cephalofair Games',
    designer: 'Isaac Childres',
    tags: ['cooperativo', 'tematico'],
  },
  {
    title: 'Splendor',
    type: GameType.BOARDGAME,
    description:
      'Colete gemas e adquira minas e meios de transporte para se tornar um mercador renascentista.',
    releaseYear: 2014,
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 30,
    publisher: 'Space Cowboys',
    designer: 'Marc André',
    tags: ['familiar', 'estrategia'],
  },
  {
    title: 'Codenames',
    type: GameType.CARDGAME,
    description:
      'Dois times competem para identificar seus agentes secretos a partir de pistas de uma palavra.',
    releaseYear: 2015,
    minPlayers: 2,
    maxPlayers: 8,
    playTimeMinutes: 15,
    publisher: 'Czech Games Edition',
    designer: 'Vlaada Chvátil',
    tags: ['party', 'familiar'],
  },
  {
    title: 'Uno',
    type: GameType.CARDGAME,
    description:
      'O clássico jogo de cartas: combine cor ou número e seja o primeiro a ficar sem cartas.',
    releaseYear: 1971,
    minPlayers: 2,
    maxPlayers: 10,
    playTimeMinutes: 30,
    publisher: 'Mattel',
    designer: 'Merle Robbins',
    tags: ['familiar', 'party'],
  },
  {
    title: 'Magic: The Gathering',
    type: GameType.CARDGAME,
    description:
      'O primeiro card game colecionável: invoque criaturas e lance magias para derrotar o oponente.',
    releaseYear: 1993,
    minPlayers: 2,
    maxPlayers: 2,
    playTimeMinutes: 40,
    publisher: 'Wizards of the Coast',
    designer: 'Richard Garfield',
    tags: ['estrategia', 'dois-jogadores'],
  },
  {
    title: 'Exploding Kittens',
    type: GameType.CARDGAME,
    description:
      'Um jogo de party rápido e caótico onde você tenta evitar puxar o gatinho explosivo.',
    releaseYear: 2015,
    minPlayers: 2,
    maxPlayers: 5,
    playTimeMinutes: 15,
    publisher: 'Exploding Kittens',
    designer: 'Elan Lee',
    tags: ['party'],
  },
  {
    title: 'Root',
    type: GameType.BOARDGAME,
    description:
      'Facções assimétricas disputam o controle de uma floresta em um jogo de guerra temático.',
    releaseYear: 2018,
    minPlayers: 2,
    maxPlayers: 4,
    playTimeMinutes: 90,
    publisher: 'Leder Games',
    designer: 'Cole Wehrle',
    tags: ['estrategia', 'tematico'],
  },
];

async function main(): Promise<void> {
  // 1) Tags — upsert pelo slug (idempotente).
  const tagBySlug = new Map<string, string>();
  for (const tag of TAGS) {
    const saved = await prisma.tag.upsert({
      where: { slug: tag.slug },
      update: { name: tag.name },
      create: { name: tag.name, slug: tag.slug },
    });
    tagBySlug.set(saved.slug, saved.id);
  }
  console.log(`Tags prontas: ${tagBySlug.size}`);

  // 2) Jogos — cria só se ainda não existir um com o mesmo título.
  let created = 0;
  let skipped = 0;
  for (const game of GAMES) {
    const existing = await prisma.game.findFirst({
      where: { title: game.title },
      select: { id: true },
    });
    if (existing) {
      skipped++;
      continue;
    }

    await prisma.game.create({
      data: {
        title: game.title,
        type: game.type,
        description: game.description,
        coverUrl: null,
        releaseYear: game.releaseYear,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
        playTimeMinutes: game.playTimeMinutes,
        publisher: game.publisher,
        designer: game.designer,
        tags: {
          create: game.tags.map((slug) => ({
            tag: { connect: { id: tagBySlug.get(slug) } },
          })),
        },
      },
    });
    created++;
  }

  console.log(`Jogos criados: ${created} | já existentes: ${skipped}`);

  // Limpa capas-placeholder antigas (placehold.co com o título escrito na
  // imagem). Sem capa real, o frontend mostra o fallback com ícone.
  const cleaned = await prisma.game.updateMany({
    where: { coverUrl: { contains: 'placehold.co' } },
    data: { coverUrl: null },
  });
  if (cleaned.count > 0) {
    console.log(`Capas-placeholder removidas: ${cleaned.count}`);
  }
}

main()
  .then(() => console.log('Seed concluído.'))
  .catch((err) => {
    console.error('Falha no seed:', err);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
