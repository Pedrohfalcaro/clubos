import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MatchRecapModal from '../../components/MatchRecapModal/MatchRecapModal';
import MatchComplementModal from '../../components/MatchComplementModal/MatchComplementModal';
import MatchScheduleModal from '../../components/MatchScheduleModal/MatchScheduleModal';
import { useGame } from '../../context/GameContext';
import type { Match } from '../../types/Match';
import { competitionNames } from '../../utils/competitions';
import { matchSignificanceLabel } from '../../types/Match';
import { getHomeAway, locationLabel, currentSeasonCompletedMatches } from '../../utils/matchStats';
import { missingDetailsLabel } from '../../utils/matchDetailStats';
import styles from './Matches.module.css';
import TeamCrest from '../../components/TeamCrest/TeamCrest';
import { hasKnockoutStage } from '../../utils/competitionEngine';
import { shootoutScore } from '../../utils/shootout';
import Icon from '../../components/Icon/Icon';

function resultLabel(result: string | null): { text: string; color: string } {
  if (result === 'win') return { text: 'Vitória', color: 'var(--success)' };
  if (result === 'draw') return { text: 'Empate', color: 'var(--warning)' };
  if (result === 'loss') return { text: 'Derrota', color: 'var(--danger)' };
  return { text: 'Agendada', color: 'var(--accent)' };
}

export default function MatchRegistration() {
  const { state, scheduleMatch, updateScheduledMatch } = useGame();
  const navigate = useNavigate();
  const teamName = state.team?.name ?? '';

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [recapMatch, setRecapMatch] = useState<Match | null>(null);
  const [complementId, setComplementId] = useState<string | null>(null);

  const scheduled = state.matches
    .filter(m => m.status === 'scheduled')
    .sort((a, b) => a.date.localeCompare(b.date));
  const completed = currentSeasonCompletedMatches(state.matches, state.season);

  function openNew() {
    setEditingMatch(null);
    setModalOpen(true);
  }

  function openEditMeta(match: Match) {
    setEditingMatch(match);
    setModalOpen(true);
  }

  function handleSubmit(data: {
    opponent: string;
    date: string;
    location: Match['location'];
    competition: string;
    significance: NonNullable<Match['significance']>;
    secondLegDate?: string;
  }) {
    if (editingMatch) {
      updateScheduledMatch(editingMatch.id, data);
    } else {
      scheduleMatch(data);
    }
  }

  const modalTitle = !editingMatch
    ? 'Agendar Partida'
    : editingMatch.status === 'completed'
      ? 'Editar dados da partida'
      : 'Editar Partida Agendada';

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Registro de Partida</h1>
          <p className={styles.sub}>{state.matches.length} partidas no total</p>
        </div>
        <button className={styles.newBtn} onClick={openNew}>
          + Agendar Partida
        </button>
      </header>

      <MatchScheduleModal
        key={editingMatch?.id ?? 'new-match'}
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingMatch(null);
        }}
        onSubmit={handleSubmit}
        competitions={competitionNames(state.seasonCompetitions)}
        knockoutCompetitions={competitionNames(state.seasonCompetitions.filter(c => hasKnockoutStage(c.format)))}
        title={modalTitle}
        initialData={editingMatch ? {
          opponent: editingMatch.opponent,
          date: editingMatch.date,
          location: editingMatch.location,
          competition: editingMatch.competition,
          significance: editingMatch.significance ?? 'normal',
        } : undefined}
        initialDate={state.currentDate ?? undefined}
      />

      <MatchComplementModal matchId={complementId} onClose={() => setComplementId(null)} />

      <MatchRecapModal
        onComplement={
          recapMatch
            ? () => {
                setComplementId(recapMatch.id);
                setRecapMatch(null);
              }
            : undefined
        }
        open={!!recapMatch}
        match={recapMatch}
        players={state.players}
        teamName={teamName}
        onClose={() => setRecapMatch(null)}
        onEdit={
          recapMatch
            ? () => {
                const id = recapMatch.id;
                setRecapMatch(null);
                navigate(`/match/${id}/play`);
              }
            : undefined
        }
      />

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Agendadas ({scheduled.length})</h2>
        {scheduled.length === 0 ? (
          <div className={styles.empty}>Nenhuma partida agendada.</div>
        ) : (
          <div className={styles.matchList}>
            {scheduled.map(match => (
              <div key={match.id} className={styles.matchCard}>
                <div className={styles.matchTop}>
                  <span className={styles.matchComp}>
                    {match.competition}
                    {match.tie ? ` · ${match.tie.leg === 1 ? 'Ida' : 'Volta'}` : ''}
                  </span>
                  <span className={styles.matchDate}>
                    {new Date(`${match.date.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR')} · {locationLabel(match.location)}
                    {match.significance && match.significance !== 'normal'
                      ? ` · ${matchSignificanceLabel(match.significance)}`
                      : ''}
                  </span>
                </div>
                <div className={styles.matchMain}>
                  <span className={styles.matchTeam}><TeamCrest name={teamName} size={22} /> {teamName}</span>
                  <span className={styles.matchVs}>×</span>
                  <span className={styles.matchTeam}><TeamCrest name={match.opponent} size={22} /> {match.opponent}</span>
                </div>
                <div className={styles.matchActions}>
                  <button type="button" className={styles.editBtn} onClick={() => openEditMeta(match)}>
                    Editar
                  </button>
                  <button type="button" className={styles.playBtn} onClick={() => navigate(`/match/${match.id}/pulse`)}>
                    Jogar Partida
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Realizadas ({completed.length})</h2>
        {completed.length === 0 ? (
          <div className={styles.empty}>Nenhuma partida realizada ainda.</div>
        ) : (
          <div className={styles.matchList}>
            {completed.map(match => {
              const res = resultLabel(match.result);
              const ha = getHomeAway(teamName, match);
              return (
                <div
                  key={match.id}
                  className={`${styles.matchCard} ${styles.matchCardClickable}`}
                  onClick={() => setRecapMatch(match)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setRecapMatch(match);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                >
                  <div className={styles.matchTop}>
                    <span className={styles.matchComp}>{match.competition}</span>
                    <span className={styles.matchDate}>
                      {new Date(`${match.date.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                  <div className={styles.matchMain}>
                    <span className={styles.matchTeam}><TeamCrest name={ha.homeTeam} size={22} /> {ha.homeTeam}</span>
                    <span className={styles.matchScore}>{ha.homeGoals} – {ha.awayGoals}</span>
                    <span className={styles.matchTeam}><TeamCrest name={ha.awayTeam} size={22} /> {ha.awayTeam}</span>
                  </div>
                  <div className={styles.matchBottom}>
                    <span className={styles.matchResult} style={{ color: res.color }}>
                      {res.text}
                      {match.shootout &&
                        ` · pênaltis ${shootoutScore(match.shootout).us}×${shootoutScore(match.shootout).them}`}
                    </span>
                    {match.goals.length > 0 && (
                      <span className={styles.matchScorers}>
                        <Icon name="goal" /> {match.goals.map(g => g.isOwnGoal ? `Gol Contra (${g.opponentScorerName})` : g.isPenalty ? `${g.playerName} (P)` : g.playerName).join(', ')}
                      </span>
                    )}
                  </div>
                  <div
                    className={styles.matchActions}
                    onClick={e => e.stopPropagation()}
                    onKeyDown={e => e.stopPropagation()}
                  >
                    {missingDetailsLabel(match) && (
                      <button type="button" className={styles.addBtn} onClick={() => setComplementId(match.id)}>
                        + {missingDetailsLabel(match)}
                      </button>
                    )}
                    <button type="button" className={styles.editBtn} onClick={() => openEditMeta(match)}>
                      Informações
                    </button>
                    <button type="button" className={styles.playBtn} onClick={() => setRecapMatch(match)}>
                      Resumo
                    </button>
                    <button type="button" className={styles.editBtn} onClick={() => navigate(`/match/${match.id}/play`)}>
                      Editar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
