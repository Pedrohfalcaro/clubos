import type { Match, MatchSideStats, MatchStats } from '../types/Match';

export type StatKey = keyof MatchSideStats;

export interface StatDef {
  key: StatKey;
  label: string;
  max: number;
  suffix?: string;
}

export const STAT_GROUPS: { title: string; stats: StatDef[] }[] = [
  {
    title: 'Ataque',
    stats: [
      { key: 'shots', label: 'Finalizações', max: 99 },
      { key: 'shotsOnTarget', label: 'No gol', max: 99 },
      { key: 'corners', label: 'Escanteios', max: 40 },
      { key: 'offsides', label: 'Impedimentos', max: 40 },
    ],
  },
  {
    title: 'Construção',
    stats: [
      { key: 'passes', label: 'Passes', max: 1500 },
      { key: 'passAccuracy', label: 'Precisão de passe', max: 100, suffix: '%' },
    ],
  },
  {
    title: 'Defesa e disciplina',
    stats: [
      { key: 'tackles', label: 'Desarmes', max: 99 },
      { key: 'saves', label: 'Defesas do goleiro', max: 50 },
      { key: 'fouls', label: 'Faltas', max: 60 },
    ],
  },
];

export const ALL_STATS: StatDef[] = STAT_GROUPS.flatMap(g => g.stats);

/** Números que saem sozinhos do que já foi registrado na partida. */
export interface AutoMatchNumbers {
  goalsFor: number;
  goalsAgainst: number;
  /** Gols marcados por finalização própria (sem gol contra do adversário). */
  teamShotGoals: number;
  /** Idem para o adversário (sem gol contra nosso). */
  opponentShotGoals: number;
  assists: number;
  penaltyGoals: number;
  yellow: number;
  red: number;
  opponentYellow: number;
  opponentRed: number;
  subs: number;
  opponentSubs: number;
}

type AutoSource = Pick<
  Match,
  | 'goalsFor'
  | 'goalsAgainst'
  | 'goals'
  | 'assists'
  | 'cards'
  | 'opponentGoals'
  | 'opponentCards'
  | 'opponentSubs'
  | 'substitutions'
>;

export function autoMatchNumbers(m: AutoSource): AutoMatchNumbers {
  const goals = m.goals ?? [];
  const cards = m.cards ?? [];
  const oppCards = m.opponentCards ?? [];
  const subs = m.substitutions ?? [];
  const ownByThem = goals.filter(g => g.isOwnGoal).length;
  const ownByUs = (m.opponentGoals ?? []).filter(g => g.isOwnGoal).length;
  return {
    goalsFor: m.goalsFor,
    goalsAgainst: m.goalsAgainst,
    teamShotGoals: Math.max(0, m.goalsFor - ownByThem),
    opponentShotGoals: Math.max(0, m.goalsAgainst - ownByUs),
    assists: (m.assists ?? []).length,
    penaltyGoals: goals.filter(g => g.isPenalty).length,
    yellow: cards.filter(c => c.type === 'yellow').length,
    red: cards.filter(c => c.type === 'red').length,
    opponentYellow: oppCards.filter(c => c.type === 'yellow').length,
    opponentRed: oppCards.filter(c => c.type === 'red').length,
    subs: subs.filter(s => s.side === 'team').length,
    opponentSubs: (m.opponentSubs ?? []).length + subs.filter(s => s.side === 'opponent').length,
  };
}

/** Defesas deduzidas: finalizações no gol do rival que não viraram gol. */
export function derivedSaves(
  rivalOnTarget: number | undefined,
  rivalShotGoals: number,
): number | undefined {
  if (rivalOnTarget == null) return undefined;
  return Math.max(0, rivalOnTarget - rivalShotGoals);
}

/** Valor de uma estatística, completando defesas automaticamente quando possível. */
export function statValue(
  stats: MatchStats,
  side: 'team' | 'opponent',
  key: StatKey,
  auto: AutoMatchNumbers,
): number | undefined {
  const own = stats[side][key];
  if (own != null || key !== 'saves') return own;
  return side === 'team'
    ? derivedSaves(stats.opponent.shotsOnTarget, auto.opponentShotGoals)
    : derivedSaves(stats.team.shotsOnTarget, auto.teamShotGoals);
}

/** Remove campos vazios; `undefined` quando nada foi informado. */
export function cleanMatchStats(stats: MatchStats): MatchStats | undefined {
  const strip = (side: MatchSideStats): MatchSideStats =>
    Object.fromEntries(Object.entries(side).filter(([, v]) => v != null));
  const team = strip(stats.team);
  const opponent = strip(stats.opponent);
  const empty =
    stats.possession == null && !Object.keys(team).length && !Object.keys(opponent).length;
  if (empty) return undefined;
  return {
    ...(stats.possession != null ? { possession: stats.possession } : {}),
    team,
    opponent,
  };
}

/** Rótulo do botão para completar o que faltou; `null` quando não falta nada. */
export function missingDetailsLabel(m: Match): string | null {
  const noRatings = !m.playerRatings?.length;
  if (!m.stats && noRatings) return 'Adicionar dados e notas';
  if (!m.stats) return 'Adicionar dados';
  if (noRatings) return 'Adicionar notas';
  return null;
}

export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}
