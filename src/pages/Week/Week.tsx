import { useGame } from '../../context/GameContext';
import RecapView from '../../components/WeeklyRecap/RecapView';
import styles from '../../components/WeeklyRecap/WeeklyRecap.module.css';

export default function Week() {
  const { state } = useGame();
  const recaps = state.livelife.recaps ?? [];
  const [latest, ...older] = recaps;

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.pageTitle}>Semana no clube</h1>
        <p className={styles.pageSub}>
          A cada 7 dias de jogo, um resumo com resultados, moral, caixa, manchetes e o que ainda precisa de você.
        </p>
      </header>

      {!latest ? (
        <p className={styles.empty}>
          O primeiro recap sai depois de 7 dias avançando no calendário.
        </p>
      ) : (
        <>
          <section className={styles.card}>
            <RecapView recap={latest} />
          </section>
          {older.length > 0 && (
            <div className={styles.older}>
              {older.map(r => (
                <section key={r.id} className={styles.card}>
                  <RecapView recap={r} compact />
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
