/** Dossiê das coletivas que não são a pós-jogo: pré-jogo, lesão, convocação, crise e arco. */
import type { Manager } from '../types/Manager';
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';
import type { PressContext } from '../types/PressConference';
import type { SocialPost } from '../types/Social';
import type { ActiveStoryArc } from '../types/StoryArc';
import type { Team } from '../types/Team';
import { careerMemory } from './chronicle';
import { managerLines } from './matchContext';

export interface PressDossierInput {
  context: PressContext;
  team: Team;
  manager?: Manager | null;
  season: string | number;
  matches: Match[];
  players: Player[];
  posts: SocialPost[];
  match?: Match | null;
  injuredPlayerId?: string;
  balance: number;
  wageBill: number;
  pressFriction: number;
  arc?: ActiveStoryArc | null;
}

const OUTCOME = { win: 'vitória', draw: 'empate', loss: 'derrota' } as const;

const money = (n: number) => `R$ ${Math.round(n).toLocaleString('pt-BR')}`;

const section = (title: string, items: string[]) => (items.length ? ['', title, ...items] : []);

function contextBlock(i: PressDossierInput): string[] {
  const out = i.players
    .filter(p => p.availability && p.availability !== 'disponivel')
    .map(p => `${p.name} (${p.position}, ${p.availability}${p.injuryDaysRemaining ? `, ${p.injuryDaysRemaining} dias` : ''})`);

  if (i.context === 'pre_match' || i.context === 'callup') {
    const m = i.match;
    return [
      ...section(
        i.context === 'pre_match' ? 'PRÓXIMA PARTIDA (ainda não aconteceu)' : 'PARTIDA IMPORTANTE QUE SE APROXIMA',
        m ? [`${m.date.slice(0, 10)} · ${m.competition} · contra ${m.opponent} (${m.location === 'home' ? 'em casa' : m.location === 'away' ? 'fora' : 'campo neutro'})`] : [],
      ),
      ...section('DESFALQUES', out.slice(0, 8)),
    ];
  }
  if (i.context === 'injury') {
    const p = i.players.find(x => x.id === i.injuredPlayerId);
    if (!p) return [];
    const rank = [...i.players].sort((a, b) => b.overall - a.overall).findIndex(x => x.id === p.id) + 1;
    return section('ATLETA LESIONADO', [
      `${p.name}, ${p.position}, ${p.age} anos, ${rank}º melhor do elenco, fora por cerca de ${p.injuryDaysRemaining ?? '?'} dias`,
    ]);
  }
  if (i.context === 'finance_crisis') {
    return section('SITUAÇÃO FINANCEIRA', [
      `Caixa: ${money(i.balance)}`,
      `Folha salarial mensal: ${money(i.wageBill)}`,
      `Confiança da diretoria: ${i.team.boardConfidence}`,
    ]);
  }
  if (i.context === 'story_arc' && i.arc) {
    const last = i.posts.find(p => p.arcId === i.arc!.id);
    return section('ASSUNTO DO MOMENTO', [
      `Arco: ${i.arc.title}${i.arc.playerName ? ` (${i.arc.playerName})` : ''}`,
      ...(last ? [`Última manchete: ${last.content}`] : []),
    ]);
  }
  return [];
}

export function buildPressDossier(i: PressDossierInput): string {
  const recent = i.matches
    .filter(m => m.status === 'completed' && m.result)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)
    .map(m => `${m.date.slice(0, 10)} ${m.competition}: ${OUTCOME[m.result!]} ${m.goalsFor}x${m.goalsAgainst} contra ${m.opponent}`);
  const scorers = i.players
    .filter(p => (p.stats?.goals ?? 0) > 0)
    .sort((a, b) => b.stats.goals - a.stats.goals)
    .slice(0, 5)
    .map(p => `${p.name} ${p.stats.goals}`);
  const published = i.posts
    .filter(p => p.type === 'headline' || p.type === 'coach_post')
    .slice(0, 6)
    .map(p => `${p.author}: ${p.content}`);
  const memory = careerMemory(i.team);

  return [
    `Clube: ${i.team.name}`,
    ...managerLines(i.manager),
    `Temporada: ${i.season}`,
    `Confiança (0 a 100): diretoria ${i.team.boardConfidence}, torcida ${i.team.supporterConfidence}, mídia ${i.team.mediaConfidence ?? 50}`,
    `Atrito com a imprensa (0 a 100): ${i.pressFriction}`,
    ...section('HISTÓRIA ATÉ AQUI', memory ? [memory] : []),
    ...contextBlock(i),
    ...section('ÚLTIMOS JOGOS', recent),
    ...section('ARTILHEIROS NA TEMPORADA', scorers),
    ...section('PUBLICADO E DECLARADO RECENTEMENTE', published),
  ].join('\n');
}
