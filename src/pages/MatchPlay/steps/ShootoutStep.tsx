import TeamCrest from '../../../components/TeamCrest/TeamCrest';
import type { MatchLocation, Shootout, ShootoutKick } from '../../../types/Match';
import type { Player } from '../../../types/Player';
import { REGULAR_KICKS, shootoutScore, shootoutWinner, withSuddenDeath } from '../../../utils/shootout';
import styles from './ShootoutStep.module.css';

interface Props {
  teamName: string;
  opponentName: string;
  location: MatchLocation;
  /** Atletas que estiveram na partida. */
  takers: Player[];
  shootout: Shootout;
  onChange: (shootout: Shootout) => void;
}

type Side = 'us' | 'them';

const nextState = (scored: boolean | null) => (scored == null ? true : scored ? false : null);

export default function ShootoutStep({ teamName, opponentName, location, takers, shootout, onChange }: Props) {
  const score = shootoutScore(shootout);
  const winner = shootoutWinner(shootout);
  const order: Side[] = location === 'away' ? ['them', 'us'] : ['us', 'them'];
  const nameOf = (side: Side) => (side === 'us' ? teamName : opponentName);

  function patch(side: Side, index: number, kick: Partial<ShootoutKick>) {
    onChange(
      withSuddenDeath({
        ...shootout,
        [side]: shootout[side].map((k, i) => (i === index ? { ...k, ...kick } : k)),
      }),
    );
  }

  return (
    <div className={styles.wrap}>
      <h2 className={styles.title}>Pênaltis</h2>

      <div className={styles.scoreboard}>
        <div className={styles.club}>
          <TeamCrest name={nameOf(order[0])} size={48} />
          <span>{nameOf(order[0])}</span>
        </div>
        <div className={styles.score}>
          {score[order[0]]} <small>×</small> {score[order[1]]}
        </div>
        <div className={styles.club}>
          <TeamCrest name={nameOf(order[1])} size={48} />
          <span>{nameOf(order[1])}</span>
        </div>
      </div>

      <p className={`${styles.status} ${winner ? styles.decided : ''}`} role="status">
        {winner
          ? `${nameOf(winner)} vence nos pênaltis`
          : 'Toque na bola: um toque é gol, dois é erro, três limpa'}
      </p>

      <div className={styles.columns}>
        {order.map(side => (
          <ol key={side} className={styles.column}>
            {shootout[side].map((kick, i) => (
              <li key={i} className={styles.kick}>
                <button
                  type="button"
                  className={`${styles.ball} ${kick.scored === true ? styles.goal : ''} ${kick.scored === false ? styles.miss : ''}`}
                  onClick={() => patch(side, i, { scored: nextState(kick.scored) })}
                  aria-label={`${nameOf(side)}, cobrança ${i + 1}: ${kick.scored == null ? 'não batida' : kick.scored ? 'gol' : 'perdeu'}`}
                >
                  {kick.scored == null ? i + 1 : kick.scored ? '⚽' : '✕'}
                </button>
                {side === 'us' ? (
                  <select
                    className={styles.taker}
                    value={kick.playerId ?? ''}
                    aria-label={`Batedor ${i + 1}`}
                    onChange={e =>
                      patch(side, i, {
                        playerId: e.target.value || undefined,
                        name: takers.find(p => p.id === e.target.value)?.name,
                      })
                    }
                  >
                    <option value="">Batedor…</option>
                    {takers.map(p => (
                      <option
                        key={p.id}
                        value={p.id}
                        // Nas cinco primeiras ninguém bate duas vezes
                        disabled={i < REGULAR_KICKS && shootout.us.some((k, j) => j !== i && j < REGULAR_KICKS && k.playerId === p.id)}
                      >
                        {p.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className={styles.taker}
                    value={kick.name ?? ''}
                    placeholder="Batedor"
                    aria-label={`Batedor ${i + 1} de ${opponentName}`}
                    onChange={e => patch(side, i, { name: e.target.value || undefined })}
                  />
                )}
              </li>
            ))}
          </ol>
        ))}
      </div>

      {shootout.us.length > REGULAR_KICKS && <p className={styles.status}>Cobranças alternadas</p>}
    </div>
  );
}
