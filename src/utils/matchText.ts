/** Resumo da partida em texto puro, para colar em um chat ou mensagem. */
import { matchSignificanceLabel, type Match } from '../types/Match';
import { formationLabel } from './formations';
import { ALL_STATS, autoMatchNumbers, percent, statValue } from './matchDetailStats';
import { getHomeAway, locationLabel } from './matchStats';
import { buildMatchTimeline, formatTimelineMinute } from './matchTimeline';
import { shootoutScore } from './shootout';
import { styleLabel } from './tacticalStyles';

const EVENT_LABELS: Record<string, string> = {
  goal: 'Gol',
  penalty: 'Gol de pênalti',
  own_goal: 'Gol contra',
  yellow_card: 'Amarelo',
  red_card: 'Vermelho',
  sub: 'Substituição',
  injury: 'Lesão',
};

const number = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export function buildMatchText(match: Match, teamName: string, names: Map<string, string>): string {
  const { homeTeam, awayTeam, homeGoals, awayGoals } = getHomeAway(teamName, match);
  const away = match.location === 'away';
  const date = new Date(`${match.date.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR');

  const lines = [
    `${match.competition} · ${date} · ${locationLabel(match.location)}`,
    ...(match.significance && match.significance !== 'normal'
      ? [matchSignificanceLabel(match.significance)]
      : []),
    '',
    'RESULTADO',
    `${homeTeam} ${homeGoals} x ${awayGoals} ${awayTeam}`,
  ];
  if (match.tie) lines.push(match.tie.leg === 1 ? 'Jogo de ida' : 'Jogo de volta');
  if (match.shootout) {
    const { us, them } = shootoutScore(match.shootout);
    lines.push(`Pênaltis: ${away ? them : us} x ${away ? us : them}`);
  }

  const lineup = match.lineup;
  const listNames = (ids: string[]) => ids.map(id => names.get(id)).filter(Boolean).join(', ');
  if (lineup?.formation.length) {
    const style = lineup.style ? ` · ${styleLabel(lineup.style)}` : '';
    const formation = lineup.formationKey ? ` (${formationLabel(lineup.formationKey)}${style})` : '';
    lines.push('', `ESCALAÇÃO${formation}`, `Titulares: ${listNames(lineup.formation.map(f => f.playerId))}`);
    if (lineup.bench.length) lines.push(`Banco: ${listNames(lineup.bench)}`);
  }

  const events = buildMatchTimeline(match, away ? 'away' : 'home');
  if (events.length) {
    lines.push('', 'LANCES');
    for (const e of events) {
      const club = e.pitchSide === 'home' ? homeTeam : awayTeam;
      const assist = e.assist ? ` (assist.: ${e.assist})` : '';
      lines.push(
        `${formatTimelineMinute(e.minute)} ${EVENT_LABELS[e.icon] ?? 'Lance'} - ${e.title}${assist} [${club}]`,
      );
    }
  }

  const ratings = (match.playerRatings ?? [])
    .filter(r => r.rating != null && names.has(r.playerId))
    .sort((a, b) => b.rating! - a.rating!);
  if (ratings.length) {
    lines.push('', 'NOTAS');
    for (const r of ratings) {
      const tag =
        r.playerId === match.motmPlayerId
          ? ' (destaque)'
          : r.playerId === match.worstPlayerId
            ? ' (pior em campo)'
            : '';
      lines.push(`${names.get(r.playerId)} - ${number(r.rating!)}${tag}`);
    }
  }

  // Mesma ordem do placar: mandante à esquerda
  const row = (label: string, us?: number | null, them?: number | null, suffix = '') => {
    const text = (v?: number | null) => (v == null ? '—' : `${number(v)}${suffix}`);
    const [left, right] = away ? [them, us] : [us, them];
    lines.push(`${label}: ${text(left)} x ${text(right)}`);
  };
  const auto = autoMatchNumbers(match);
  const stats = match.stats;
  lines.push('', `DADOS (${homeTeam} x ${awayTeam})`);
  if (stats) {
    if (stats.possession != null) row('Posse de bola', stats.possession, 100 - stats.possession, '%');
    for (const def of ALL_STATS) {
      const us = statValue(stats, 'team', def.key, auto);
      const them = statValue(stats, 'opponent', def.key, auto);
      if (us != null || them != null) row(def.label, us, them, def.suffix);
    }
    const { team, opponent } = stats;
    if (team.shots || opponent.shots) {
      const onTarget = (shots?: number, target?: number) => (target == null ? null : percent(target, shots ?? 0));
      row('Pontaria', onTarget(team.shots, team.shotsOnTarget), onTarget(opponent.shots, opponent.shotsOnTarget), '%');
      row('Conversão em gol', percent(auto.teamShotGoals, team.shots ?? 0), percent(auto.opponentShotGoals, opponent.shots ?? 0), '%');
    }
  }
  // Contabilizados do próprio registro (cartões/substituições do adversário só no modo Ao Vivo)
  row('Cartões amarelos', auto.yellow, auto.opponentYellow);
  row('Cartões vermelhos', auto.red, auto.opponentRed);
  row('Substituições', auto.subs, auto.opponentSubs);

  if (match.description?.trim()) lines.push('', 'OBSERVAÇÕES', match.description.trim());

  return lines.join('\n');
}
