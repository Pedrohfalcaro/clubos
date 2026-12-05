import { useGame } from '../../context/GameContext';
import type { MatchLocation, MatchStats } from '../../types/Match';
import { dataColorVars } from '../../utils/dataColors';
import { ALL_STATS, statValue, type AutoMatchNumbers } from '../../utils/matchDetailStats';
import { SideNames, StatRow } from './StatBar';
import styles from './MatchStats.module.css';

interface Props {
  teamName: string;
  opponentName: string;
  location: MatchLocation;
  stats: MatchStats;
  auto: AutoMatchNumbers;
}

export default function MatchStatsComparison({ teamName, opponentName, location, stats, auto }: Props) {
  const { state } = useGame();
  const flip = location === 'away';
  return (
    <div className={styles.card} style={dataColorVars(state.team)}>
      <h3 className={styles.cardTitle}>Dados da partida</h3>
      <SideNames teamName={teamName} opponentName={opponentName} flip={flip} />
      {stats.possession != null && (
        <StatRow label="Posse de bola" us={stats.possession} them={100 - stats.possession} suffix="%" max={100} flip={flip} />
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
            flip={flip}
          />
        );
      })}
    </div>
  );
}
