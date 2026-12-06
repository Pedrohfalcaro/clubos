import { useMemo } from 'react';
import { useGame } from '../../context/GameContext';
import { clubMarks, idols } from '../../utils/clubMarks';
import styles from './Trophies.module.css';

const IDOL_LISTS = [
  { metric: 'goals', title: 'Maiores artilheiros' },
  { metric: 'assists', title: 'Maiores garçons' },
  { metric: 'appearances', title: 'Quem mais jogou' },
] as const;

export default function ClubMarks() {
  const { state } = useGame();
  const marks = useMemo(
    () => clubMarks(state.matches, [...state.formerPlayers, ...state.players]),
    [state.matches, state.players, state.formerPlayers],
  );

  return (
    <>
      <section>
        <h2 className={styles.sectionTitle}>Marcas do clube</h2>
        {marks.length === 0 ? (
          <p className={styles.emptyInline}>Jogue algumas partidas para as marcas aparecerem.</p>
        ) : (
          <div className={styles.marks}>
            {marks.map(mark => (
              <article key={mark.title} className={styles.mark}>
                <span>{mark.title}</span>
                <strong>{mark.value}</strong>
                <p>{mark.detail}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className={styles.sectionTitle}>Ídolos</h2>
        <div className={styles.recordsGrid}>
          {IDOL_LISTS.map(({ metric, title }) => {
            const list = idols(state.players, state.formerPlayers, state.matches, metric);
            return (
              <article key={metric} className={styles.recordCard}>
                <h3 className={styles.recordCardTitle}>{title}</h3>
                {list.length === 0 ? (
                  <p className={styles.emptyInline}>Ninguém pontuou ainda.</p>
                ) : (
                  list.map((idol, i) => (
                    <div key={idol.id} className={styles.recordRow}>
                      <span className={styles.recordPos}>{i + 1}º</span>
                      <span className={styles.recordName}>
                        {idol.name}
                        {idol.former ? ' (ex)' : ''}
                      </span>
                      <span className={styles.recordValue}>{idol.value}</span>
                    </div>
                  ))
                )}
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
