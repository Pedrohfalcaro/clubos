import { useNavigate } from 'react-router-dom';
import { useGame } from '../../context/GameContext';
import RecapView from './RecapView';
import styles from './WeeklyRecap.module.css';

/** Último recap "Semana no clube", na Dashboard. */
export default function WeeklyRecapCard() {
  const { state } = useGame();
  const navigate = useNavigate();
  const recap = state.livelife.recaps?.[0];
  if (!recap) return null;
  return (
    <section className={styles.card} aria-label="Semana no clube">
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>Semana no clube</h2>
        <button type="button" className={styles.link} onClick={() => navigate('/semana')}>
          Ver todas
        </button>
      </div>
      <RecapView recap={recap} compact />
    </section>
  );
}
