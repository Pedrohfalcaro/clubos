/** Situações que podem render um arco novo (diferentes dos quatro arcos fixos). */
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';

export interface ArcSignal {
  key: string;
  description: string;
  playerId?: string;
  playerName?: string;
}

export function findArcSignal(input: {
  matches: Match[];
  players: Player[];
  balance: number;
  wageBill: number;
}): ArcSignal | null {
  const done = input.matches
    .filter(m => m.status === 'completed' && m.result)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (done.length < 3) return null;
  const active = input.players.filter(p => p.status !== 'Aposentado' && p.status !== 'Emprestado');
  const signals: ArcSignal[] = [];
  const forPlayer = (key: string, p: Player, description: string) =>
    signals.push({ key: `${key}:${p.id}`, description, playerId: p.id, playerName: p.name });

  const drought = active.find(
    p => ['ATA', 'PE', 'PD'].includes(p.position) && p.overall >= 70 && p.stats.matches >= 5 && p.stats.goals === 0,
  );
  if (drought) forPlayer('seca', drought, `${drought.name} (atacante) não marcou em ${drought.stats.matches} jogos`);
  const gem = active.find(p => p.age <= 21 && p.stats.goals + p.stats.assists >= 3);
  if (gem) {
    forPlayer('joia', gem, `o jovem ${gem.name} está estourando: ${gem.stats.goals} gols e ${gem.stats.assists} assistências`);
  }
  const star = [...active]
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 4)
    .find(p => p.contractYearsLeft === 1);
  if (star) forPlayer('contrato', star, `${star.name}, peça importante, está no último ano de contrato`);
  if (done.slice(0, 3).every(r => r.result === 'win')) {
    signals.push({ key: 'embalo', description: 'o time venceu as três últimas partidas e a expectativa disparou' });
  }
  if (done.slice(0, 4).filter(r => r.result === 'draw').length >= 3) {
    signals.push({ key: 'empates', description: 'o time empatou três das últimas quatro partidas' });
  }
  if (input.wageBill > 0 && input.balance < input.wageBill) {
    signals.push({ key: 'caixa', description: 'o caixa não cobre um mês de folha salarial' });
  }

  if (!signals.length) return null;
  return signals[Math.floor(Math.random() * signals.length)];
}
