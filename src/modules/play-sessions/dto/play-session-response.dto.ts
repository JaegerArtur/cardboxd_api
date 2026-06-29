import type {
  Game,
  PlaySession,
  PlaySessionParticipant,
} from '../../../../generated/prisma/client';

export interface PlaySessionParticipantResponse {
  displayName: string;
  userId: string | null;
  score: number | null;
  isWinner: boolean;
}

export interface PlaySessionGame {
  id: string;
  title: string;
  type: Game['type'];
  coverUrl: string | null;
}

export interface PlaySessionResponse {
  id: string;
  gameId: string;
  game: PlaySessionGame;
  playedAt: Date;
  durationMinutes: number | null;
  notes: string | null;
  participants: PlaySessionParticipantResponse[];
  createdAt: Date;
}

type SessionWithRel = PlaySession & {
  game: Game;
  participants: PlaySessionParticipant[];
};

export function toPlaySessionResponse(
  session: SessionWithRel,
): PlaySessionResponse {
  return {
    id: session.id,
    gameId: session.gameId,
    game: {
      id: session.game.id,
      title: session.game.title,
      type: session.game.type,
      coverUrl: session.game.coverUrl,
    },
    playedAt: session.playedAt,
    durationMinutes: session.durationMinutes,
    notes: session.notes,
    participants: session.participants.map((p) => ({
      displayName: p.displayName,
      userId: p.userId,
      score: p.score,
      isWinner: p.isWinner,
    })),
    createdAt: session.createdAt,
  };
}
