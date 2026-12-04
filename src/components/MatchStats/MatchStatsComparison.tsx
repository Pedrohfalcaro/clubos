import type { MatchStats } from '../../types/Match';
import { ALL_STATS, statValue, type AutoMatchNumbers } from '../../utils/matchDetailStats';
import { StatRow } from './StatBar';
import styles from './MatchStats.module.css';

interface Props {
  teamName: string;
  opponentName: string;
  stats: MatchStats;
  auto: AutoMatchNumbers;
}

export default function MatchStatsComparison({ teamName, opponentName, stats, auto }: Props) {
  return (
    <div className={styles.card}>
      <h3 className={styles.cardTitle}>Dados da partida</h3>
      <div className={styles.sides}>
        <span className={styles.sideName}><i className={styles.dotUs} />{teamName}</span>
        <span className={styles.sideName}>{opponentName}<i className={styles.dotThem} /></span>
      </div>
      {stats.possession != null && (
        <StatRow label="Posse de bola" us={stats.possession} them={100 - stats.possession} suffix="%" max={100} />
      )}
      {ALL_STATS.map(def => {
        const us = statValue(stats, 'team', def.key, auto);
        const them = statValue(stats, 'opponent', def.key, auto);
        if (us == null && them == null) return null;
        return (
          <StatRow
            key={def.key}
            label={def.label}
            us={us}
            them={them}
            suffix={def.suffix}
            max={def.suffix === '%' ? 100 : undefined}
          />
        );
      })}
    </div>
  );
}
