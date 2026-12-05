import { useState } from 'react';
import { useGame } from '../../context/GameContext';
import MatchSummaryStep, { buildRatingsArray } from '../../pages/MatchPlay/MatchSummaryStep';
import MatchStatsStep from '../../pages/MatchPlay/steps/MatchStatsStep';
import type { Match, MatchStats } from '../../types/Match';
import { autoMatchNumbers, cleanMatchStats } from '../../utils/matchDetailStats';
import { getHomeAway } from '../../utils/matchStats';
import styles from './MatchComplementModal.module.css';

interface Props {
  matchId: string | null;
  onClose: () => void;
}

/** Completa dados e notas de um jogo já registrado, sem refazer a partida. */
export default function MatchComplementModal({ matchId, onClose }: Props) {
  const { state } = useGame();
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return null;
  return <ComplementForm key={match.id} match={match} onClose={onClose} />;
}

function ComplementForm({ match, onClose }: { match: Match; onClose: () => void }) {
  const { state, patchMatchDetails } = useGame();
  const teamName = state.team?.name ?? 'Meu time';
  const players = [...state.players, ...state.formerPlayers];

  const [tab, setTab] = useState<'stats' | 'ratings'>(match.stats ? 'ratings' : 'stats');
  const [stats, setStats] = useState<MatchStats>(() => match.stats ?? { team: {}, opponent: {} });
  const [ratings, setRatings] = useState<Record<string, number | null>>(() =>
    Object.fromEntries((match.playerRatings ?? []).map(r => [r.playerId, r.rating])),
  );
  const [motm, setMotm] = useState<string | null>(match.motmPlayerId ?? null);
  const [worst, setWorst] = useState<string | null>(match.worstPlayerId ?? null);
  const [description, setDescription] = useState(match.description ?? '');

  const subs = (match.substitutions ?? []).filter(s => s.side === 'team');
  // Partidas antigas/importadas podem não ter escalação — usa quem consta como tendo jogado
  const hasLineup = !!match.lineup?.formation.length;
  const recorded = hasLineup ? match.lineup!.formation.map(f => f.playerId) : match.playerMatches;
  // Sem nenhum registro de quem jogou, deixa avaliar qualquer atleta do elenco
  const starters = recorded.length ? recorded : state.players.map(p => p.id);
  const bench = hasLineup ? match.lineup!.bench : [];

  const { homeTeam, awayTeam, homeGoals, awayGoals } = getHomeAway(teamName, match);

  function save() {
    patchMatchDetails(match.id, {
      stats: cleanMatchStats(stats),
      playerRatings: buildRatingsArray(ratings),
      motmPlayerId: motm ?? undefined,
      worstPlayerId: worst ?? undefined,
      description: description.trim() || undefined,
    });
    onClose();
  }

  return (
    <div className={styles.overlay}>
      <div className={styles.modal} role="dialog" aria-modal="true" aria-label="Completar partida">
        <header className={styles.header}>
          <div>
            <h2>{homeTeam} {homeGoals} × {awayGoals} {awayTeam}</h2>
            <p>Complete os dados e as notas. Placar, gols e escalação não mudam.</p>
          </div>
          <div className={styles.tabs} role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'stats'} className={tab === 'stats' ? styles.on : ''} onClick={() => setTab('stats')}>
              Dados
            </button>
            <button type="button" role="tab" aria-selected={tab === 'ratings'} className={tab === 'ratings' ? styles.on : ''} onClick={() => setTab('ratings')}>
              Notas
            </button>
          </div>
        </header>

        <div className={styles.body}>
          {tab === 'stats' ? (
            <MatchStatsStep
              teamName={teamName}
              opponentName={match.opponent}
              location={match.location}
              stats={stats}
              onChange={setStats}
              auto={autoMatchNumbers(match)}
            />
          ) : (
            <MatchSummaryStep
              players={players}
              starters={starters}
              bench={bench}
              teamSubs={subs}
              teamCards={match.cards.map((c, i) => ({
                id: String(i),
                playerId: c.playerId,
                playerName: c.playerName,
                type: c.type,
                minute: { base: c.minute, stoppage: c.stoppage },
              }))}
              ratings={ratings}
              onRatingsChange={setRatings}
              motmPlayerId={motm}
              worstPlayerId={worst}
              onMotmChange={setMotm}
              onWorstChange={setWorst}
              description={description}
              onDescriptionChange={setDescription}
            />
          )}
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.cancel} onClick={onClose}>Cancelar</button>
          <button type="button" className={styles.save} onClick={save}>Salvar</button>
        </footer>
      </div>
    </div>
  );
}
