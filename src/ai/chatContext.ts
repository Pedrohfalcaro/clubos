/** Ficha do personagem com quem o técnico está conversando. */
import type { ChatPromise } from '../types/Chat';
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';
import type { Team } from '../types/Team';
import { careerMemory } from './chronicle';

const OUTCOME = { win: 'vitória', draw: 'empate', loss: 'derrota' } as const;

function recent(matches: Match[]): Match[] {
  return matches
    .filter(m => m.status === 'completed' && m.result)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
}

const results = (list: Match[]) =>
  list.map(m => `${OUTCOME[m.result!]} ${m.goalsFor}x${m.goalsAgainst} contra ${m.opponent}`).join('; ') || 'nenhum ainda';

const promiseLine = (p: ChatPromise) =>
  p.kind === 'minutes'
    ? `O técnico prometeu minutos (jogar ${p.need} dos ${p.window} jogos desde ${p.createdAt}): ${p.status}`
    : `Meta combinada (${p.need} vitórias em ${p.window} jogos desde ${p.createdAt}): ${p.status}`;

interface Common {
  team: Team;
  managerName: string;
  matches: Match[];
  promises: ChatPromise[];
}

export function playerDossier(input: Common & { player: Player }): string {
  const { player, team } = input;
  const last = recent(input.matches);
  const played = last.filter(m => m.playerMatches?.includes(player.id)).length;
  return [
    `Você é ${player.name}, jogador do ${team.name}. Quem escreve é o técnico ${input.managerName}. Chame-o de "professor".`,
    `Posição ${player.position}, ${player.age} anos, nível ${player.overall} (0 a 100), papel no elenco: ${player.status}.`,
    `Moral atual: ${player.morale ?? 70} de 100.${player.personality ? ` Personalidade: ${player.personality}.` : ''}`,
    player.availability && player.availability !== 'disponivel'
      ? `Situação: ${player.availability}${player.injuryDaysRemaining ? `, mais ${player.injuryDaysRemaining} dias` : ''}.`
      : '',
    `Na temporada: ${player.stats.matches} jogos, ${player.stats.goals} gols, ${player.stats.assists} assistências.`,
    `Você jogou ${played} das últimas ${last.length} partidas do time.`,
    player.contractYearsLeft != null ? `Anos de contrato restantes: ${player.contractYearsLeft}.` : '',
    `Últimos resultados: ${results(last)}.`,
    ...input.promises.slice(-3).map(promiseLine),
  ]
    .filter(Boolean)
    .join('\n');
}

export function boardDossier(
  input: Common & { role: string; balance: number; wageBill: number; goals: string[] },
): string {
  const { team } = input;
  const memory = careerMemory(team);
  return [
    `Você é ${input.role} do ${team.name}. Quem escreve é o técnico ${input.managerName}.`,
    `Confiança no técnico: diretoria ${team.boardConfidence}, torcida ${team.supporterConfidence} (0 a 100).`,
    `Caixa: R$ ${Math.round(input.balance).toLocaleString('pt-BR')}. Folha mensal: R$ ${Math.round(input.wageBill).toLocaleString('pt-BR')}.`,
    `Últimos resultados: ${results(recent(input.matches))}.`,
    input.goals.length ? `Metas da temporada: ${input.goals.join('; ')}.` : '',
    ...input.promises.slice(-3).map(promiseLine),
    memory ? `História do clube: ${memory}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
