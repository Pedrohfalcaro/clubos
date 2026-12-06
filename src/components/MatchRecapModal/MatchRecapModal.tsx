import { useMemo } from 'react';
import type { Match } from '../../types/Match';
import type { Player } from '../../types/Player';
import LocationIcon from '../Icon/LocationIcon';
import { POSITION_LABELS, ratingColor } from '../../utils/matchEvents';
import { getHomeAway, locationLabel } from '../../utils/matchStats';
import { shootoutScore } from '../../utils/shootout';
import {
  buildMatchTimeline,
  formatTimelineMinute,
  resultLetter,
} from '../../utils/matchTimeline';
import styles from './MatchRecapModal.module.css';
import Icon from '../Icon/Icon';
import CopyMatchButton from '../CopyMatchButton/CopyMatchButton';
import MatchStatsComparison from '../MatchStats/MatchStatsComparison';
import { autoMatchNumbers, missingDetailsLabel } from '../../utils/matchDetailStats';

interface MatchRecapModalProps {
  open: boolean;
  match: Match | null;
  players: Player[];
  teamName?: string;
  onClose: () => void;
  onEdit?: () => void;
  /** Abre o preenchimento de dados/notas sem editar a partida inteira. */
  onComplement?: () => void;
}

const RESULT_LABEL = {
  win: 'Vitória',
  draw: 'Empate',
  loss: 'Derrota',
} as const;

export default function MatchRecapModal({
  open,
  match,
  players,
  teamName,
  onClose,
  onEdit,
  onComplement,
}: MatchRecapModalProps) {
  const ratings = useMemo(() => {
    if (!match?.playerRatings?.length) return [];
    const byId = new Map(players.map(p => [p.id, p]));
    return [...match.playerRatings]
      .map(r => {
        const player = byId.get(r.playerId);
        return {
          playerId: r.playerId,
          rating: r.rating,
          name: player?.name ?? '—',
          position: player?.position ?? '',
        };
      })
      .filter(r => r.rating != null)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  }, [match, players]);

  const ourSide = match?.location === 'away' ? 'away' : 'home';
  const events = useMemo(
    () => (match ? buildMatchTimeline(match, ourSide) : []),
    [match, ourSide],
  );

  if (!open || !match) return null;

  const result = match.result;
  const letter = resultLetter(result);
  const resultClass =
    result === 'win' ? styles.resWin : result === 'draw' ? styles.resDraw : result === 'loss' ? styles.resLoss : '';
  const ha = getHomeAway(teamName ?? 'Nós', match);
  const homeLabel = ha.homeTeam;
  const awayLabel = ha.awayTeam;

  return (
    <div className={styles.overlay} onClick={onClose} role="presentation">
      <div
        className={styles.modal}
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-recap-title"
      >
        <header className={styles.header}>
          <div className={styles.headerTop}>
            <p className={styles.competition}>{match.competition}</p>
            <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Fechar">
              ×
            </button>
          </div>
          <h2 id="match-recap-title" className={styles.title}>
            {teamName ? `${teamName} × ${match.opponent}` : match.opponent}
          </h2>
          <p className={styles.meta}>
            <span><LocationIcon location={match.location} /> {locationLabel(match.location)}</span>
            <span>·</span>
            <span>
              {new Date(match.date + 'T12:00:00').toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </p>
        </header>

        <div className={`${styles.scoreBlock} ${resultClass}`}>
          <span className={styles.score}>
            {match.goalsFor}
            <span className={styles.scoreSep}>×</span>
            {match.goalsAgainst}
          </span>
          {letter && <span className={styles.resultBadge}>{letter}</span>}
          {result && <span className={styles.resultLabel}>{RESULT_LABEL[result]}</span>}
          {match.shootout && (
            <span className={styles.resultLabel}>
              Pênaltis {shootoutScore(match.shootout).us} × {shootoutScore(match.shootout).them}
            </span>
          )}
        </div>

        {match.description?.trim() && (
          <p className={styles.description}>{match.description.trim()}</p>
        )}

        <section className={styles.timelineSection}>
          <h3 className={styles.sectionTitle}>Acontecimentos</h3>
          {events.length === 0 ? (
            <p className={styles.tlEmpty}>Nenhum lance registrado.</p>
          ) : (
            <div className={styles.dualTimeline}>
              <div className={styles.dualHead}>
                <span>{homeLabel}</span>
                <span />
                <span>{awayLabel}</span>
              </div>
              <ul className={styles.dualList}>
                {events.map(ev => (
                  <li key={ev.id} className={styles.dualRow}>
                    <div className={`${styles.dualCell} ${styles.dualLeft}`}>
                      {ev.pitchSide === 'home' && (
                        <div className={styles.dualEvent}>
                          <span className={styles.dualIcon}><Icon name={ev.icon} /></span>
                          <div className={styles.dualText}>
                            <p className={styles.tlName}>{ev.title}</p>
                            {ev.assist && <p className={styles.tlAssist}>{ev.assist}</p>}
                          </div>
                        </div>
                      )}
                    </div>
                    <span className={styles.dualMin}>{formatTimelineMinute(ev.minute)}</span>
                    <div className={`${styles.dualCell} ${styles.dualRight}`}>
                      {ev.pitchSide === 'away' && (
                        <div className={styles.dualEvent}>
                          <span className={styles.dualIcon}><Icon name={ev.icon} /></span>
                          <div className={styles.dualText}>
                            <p className={styles.tlName}>{ev.title}</p>
                            {ev.assist && <p className={styles.tlAssist}>{ev.assist}</p>}
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {match.stats && (
          <section className={styles.ratingsSection}>
            <MatchStatsComparison
              teamName={teamName ?? 'Nós'}
              opponentName={match.opponent}
              location={match.location}
              stats={match.stats}
              auto={autoMatchNumbers(match)}
            />
          </section>
        )}

        {match.playerPerformance && ratings.length === 0 && (
          <section className={styles.ratingsSection}>
            <h3 className={styles.sectionTitle}>Sua partida</h3>
            <ul className={styles.ratingsList}>
              <li className={styles.ratingRow}>
                <span
                  className={styles.ratingValue}
                  style={{ color: ratingColor(match.playerPerformance.rating ?? null) }}
                >
                  {match.playerPerformance.rating != null
                    ? match.playerPerformance.rating.toFixed(1)
                    : '—'}
                </span>
                <span className={styles.ratingName}>
                  {match.playerPerformance.minutesPlayed != null
                    ? `${match.playerPerformance.minutesPlayed}' · `
                    : ''}
                  {match.playerPerformance.goals ?? 0}G · {match.playerPerformance.assists ?? 0}A
                </span>
                <span className={styles.ratingPos}>VOCÊ</span>
              </li>
            </ul>
          </section>
        )}

        {ratings.length > 0 && (
          <section className={styles.ratingsSection}>
            <h3 className={styles.sectionTitle}>Notas</h3>
            <ul className={styles.ratingsList}>
              {ratings.map(r => {
                const isMotm = match.motmPlayerId === r.playerId;
                const isWorst = match.worstPlayerId === r.playerId;
                const nameClass = [
                  styles.ratingName,
                  isMotm ? styles.nameMotm : '',
                  isWorst ? styles.nameWorst : '',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <li key={r.playerId} className={styles.ratingRow}>
                    <span
                      className={styles.ratingValue}
                      style={{ color: ratingColor(r.rating) }}
                    >
                      {r.rating?.toFixed(1)}
                    </span>
                    <span className={nameClass}>
                      {r.name}
                      {isMotm && <> <Icon name="star" /></>}
                      {isWorst ? ' ↓' : ''}
                    </span>
                    <span className={styles.ratingPos}>
                      {POSITION_LABELS[r.position] ?? r.position}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className={styles.actions}>
          <CopyMatchButton match={match} teamName={teamName ?? 'Nós'} className={styles.editBtn} />
          {onComplement && match.status === 'completed' && (
            <button type="button" className={styles.editBtn} onClick={onComplement}>
              {missingDetailsLabel(match) ?? 'Ajustar dados e notas'}
            </button>
          )}
          {onEdit && (
            <button type="button" className={styles.editBtn} onClick={onEdit}>
              Editar partida
            </button>
          )}
          <button type="button" className={styles.closeAction} onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
