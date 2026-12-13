import { useGame } from '../../context/GameContext';
import styles from './MoraleReviewCard.module.css';

/** "Vestiário": o que mudou na moral depois da última partida, segundo a IA. */
export default function MoraleReviewCard() {
  const { state } = useGame();
  const review = state.livelife.moraleReview;
  if (!review || review.status !== 'done' || !review.items.length) return null;
  return (
    <section className={styles.card} aria-label="Vestiário">
      <h2 className={styles.title}>Vestiário depois de {review.opponent}</h2>
      <ul className={styles.list}>
        {review.items.map(i => (
          <li key={i.playerId}>
            <span className={`${styles.delta} ${i.delta > 0 ? styles.up : styles.down}`}>
              {i.delta > 0 ? `+${i.delta}` : i.delta}
            </span>
            <strong>{i.name}</strong>
            <span className={styles.reason}>{i.reason}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
