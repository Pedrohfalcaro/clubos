export interface MatchMinute {
  base: number;
  stoppage?: number;
}

export interface SubstitutionEvent {
  id: string;
  playerInId: string;
  playerInName: string;
  playerOutId: string;
  playerOutName: string;
  minute: MatchMinute;
  side: 'team' | 'opponent';
  opponentPlayerIn?: string;
  opponentPlayerOut?: string;
}

export interface TeamGoalEntry {
  id: string;
  type: 'team' | 'own';
  playerId?: string;
  opponentScorerName?: string;
  assistPlayerId?: string;
  minute: MatchMinute;
  isPenalty?: boolean;
}

export interface TeamCardEntry {
  id: string;
  playerId: string;
  playerName: string;
  type: 'yellow' | 'red';
  minute: MatchMinute;
}

export interface OpponentGoalEntry {
  id: string;
  scorerName: string;
  assistName?: string;
  minute: MatchMinute;
  isOwnGoal?: boolean;
}

export interface OpponentCardEntry {
  id: string;
  playerName: string;
  type: 'yellow' | 'red';
  minute: MatchMinute;
}

export interface OpponentSubEntry {
  id: string;
  playerIn: string;
  playerOut: string;
  minute: MatchMinute;
}

export interface TeamInjuryEntry {
  id: string;
  playerId: string;
  playerName: string;
  minute: MatchMinute;
  note?: string;
  /** Data de retorno (ISO `YYYY-MM-DD`) — define duração da lesão no LiveLife. */
  returnDate?: string;
}

export interface PlayerMatchRating {
  playerId: string;
  rating: number | null;
}

/** Números de um lado da partida. Tudo opcional: só o que o usuário informar. */
export interface MatchSideStats {
  shots?: number;
  shotsOnTarget?: number;
  fouls?: number;
  corners?: number;
  offsides?: number;
  passes?: number;
  /** Precisão de passe, em % (0–100). */
  passAccuracy?: number;
  tackles?: number;
  saves?: number;
}

export interface MatchStats {
  /** Posse de bola do meu time, em % — a do adversário é o complemento. */
  possession?: number;
  team: MatchSideStats;
  opponent: MatchSideStats;
}

export type MatchLocation = 'home' | 'away' | 'neutral';
export type MatchResult = 'win' | 'draw' | 'loss';
export type MatchStatus = 'scheduled' | 'completed';

/** Importância narrativa da partida — alimenta manchetes do ClubOSocial. */
export type MatchSignificance =
  | 'normal'
  | 'derby'
  | 'decisive'
  | 'title'
  | 'relegation'
  | 'cup_final'
  | 'debut'
  | 'revenge'
  | 'rivalry';

export const MATCH_SIGNIFICANCE_OPTIONS: { id: MatchSignificance; label: string }[] = [
  { id: 'normal', label: 'Partida comum' },
  { id: 'derby', label: 'Clássico / Derby' },
  { id: 'rivalry', label: 'Rivalidade' },
  { id: 'decisive', label: 'Jogo decisivo' },
  { id: 'title', label: 'Disputa de título' },
  { id: 'relegation', label: 'Luta contra o rebaixamento' },
  { id: 'cup_final', label: 'Final de copa' },
  { id: 'debut', label: 'Estreia' },
  { id: 'revenge', label: 'Revanche' },
];

export function matchSignificanceLabel(value?: MatchSignificance | null): string {
  return MATCH_SIGNIFICANCE_OPTIONS.find(o => o.id === (value ?? 'normal'))?.label ?? 'Partida comum';
}

export interface GoalEvent {
  playerId: string;
  playerName: string;
  minute: number;
  stoppage?: number;
  isOwnGoal?: boolean;
  isPenalty?: boolean;
  opponentScorerName?: string;
  assistPlayerId?: string;
  assistPlayerName?: string;
}

export interface AssistEvent {
  playerId: string;
  playerName: string;
  minute: number;
  stoppage?: number;
  goalIndex?: number;
}

export interface CardEvent {
  playerId: string;
  playerName: string;
  minute: number;
  stoppage?: number;
  type: 'yellow' | 'red';
}

import type { FormationKey, FormationSlot, TacticalStyleKey } from './Tactics';

export interface MatchLineup {
  formation: FormationSlot[];
  bench: string[];
  formationKey?: FormationKey;
  style?: TacticalStyleKey;
  /** Uniforme usado na partida (id de `Team.kits`); vazio = pelo mando de campo. */
  kitId?: string;
}

import type { PlayerMatchPerformance } from './PlayerMatchPerformance';

export interface Match {
  id: string;
  teamId: string;
  date: string;
  opponent: string;
  location: MatchLocation;
  goalsFor: number;
  goalsAgainst: number;
  result: MatchResult | null;
  competition: string;
  status: MatchStatus;
  goals: GoalEvent[];
  assists: AssistEvent[];
  cards: CardEvent[];
  playerMatches: string[];
  lineup?: MatchLineup;
  substitutions?: SubstitutionEvent[];
  injuries?: TeamInjuryEntry[];
  /** @deprecated Texto legado sem minuto — preferir `opponentGoals`. Mantido para saves antigos. */
  opponentGoalScorers?: string;
  /** Gols do adversário, estruturados (minuto/assistência) — fonte usada no resumo quando presente. */
  opponentGoals?: OpponentGoalEntry[];
  /** Cartões do adversário — só para exibição no resumo (não afeta suspensão/moral do meu elenco). */
  opponentCards?: OpponentCardEntry[];
  /** Substituições do adversário — só para exibição no resumo. */
  opponentSubs?: OpponentSubEntry[];
  description?: string;
  playerRatings?: PlayerMatchRating[];
  motmPlayerId?: string;
  worstPlayerId?: string;
  clubName?: string;
  playerPerformance?: PlayerMatchPerformance;
  /** Season in which the match was scheduled / played */
  season?: number;
  /** Tipo/importância da partida (manchetes ClubOSocial). */
  significance?: MatchSignificance;
  /** Dados da partida (posse, finalizações...) — etapa opcional do registro. */
  stats?: MatchStats;
  /** Ida e volta: as duas partidas compartilham o mesmo id. */
  tie?: { id: string; leg: 1 | 2 };
  /** Disputa de pênaltis (não altera o placar nem o resultado do jogo). */
  shootout?: Shootout;
}

export interface ShootoutKick {
  /** null = cobrança ainda não marcada. */
  scored: boolean | null;
  playerId?: string;
  name?: string;
}

export interface Shootout {
  us: ShootoutKick[];
  them: ShootoutKick[];
}

export interface ScheduleMatchInput {
  opponent: string;
  date: string;
  location: MatchLocation;
  competition: string;
  significance?: MatchSignificance;
  /** Preenchido = agenda também o jogo de volta, com o mando invertido. */
  secondLegDate?: string;
}

/** Campos que podem ser completados depois, sem refazer a partida. */
export type MatchDetails = Pick<
  Match,
  'stats' | 'playerRatings' | 'motmPlayerId' | 'worstPlayerId' | 'description'
>;

export interface CompleteMatchInput {
  matchId: string;
  goalsFor: number;
  goalsAgainst: number;
  goals: GoalEvent[];
  assists: AssistEvent[];
  cards: CardEvent[];
  playerMatches: string[];
  lineup: MatchLineup;
  substitutions?: SubstitutionEvent[];
  injuries?: TeamInjuryEntry[];
  opponentGoalScorers?: string;
  opponentGoals?: OpponentGoalEntry[];
  opponentCards?: OpponentCardEntry[];
  opponentSubs?: OpponentSubEntry[];
  description?: string;
  playerRatings?: PlayerMatchRating[];
  motmPlayerId?: string;
  worstPlayerId?: string;
  stats?: MatchStats;
  shootout?: Shootout;
}
