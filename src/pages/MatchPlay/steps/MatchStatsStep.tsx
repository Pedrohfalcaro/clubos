import { useState } from 'react';
import type { MatchSideStats, MatchStats } from '../../../types/Match';
import {
  STAT_GROUPS,
  cleanMatchStats,
  derivedSaves,
  percent,
  type AutoMatchNumbers,
  type StatDef,
} from '../../../utils/matchDetailStats';
import { DualBar, StatRow } from '../../../components/MatchStats/StatBar';
import shared from '../../../components/MatchStats/MatchStats.module.css';
import styles from './MatchStatsStep.module.css';

interface Props {
  teamName: string;
  opponentName: string;
  stats: MatchStats;
  onChange: (s: MatchStats) => void;
  auto: AutoMatchNumbers;
}

type Side = 'team' | 'opponent';

function Stepper({
  value,
  min,
  max,
  suggestion,
  label,
  onChange,
}: {
  value?: number;
  min: number;
  max: number;
  suggestion?: number;
  label: string;
  onChange: (v: number | undefined) => void;
}) {
  // Texto local enquanto digita — os limites só valem ao sair do campo
  const [draft, setDraft] = useState<string | null>(null);
  const step = max > 200 ? 10 : 1;

  function commit() {
    if (draft == null) return;
    onChange(draft === '' ? undefined : Math.min(max, Math.max(min, Number(draft))));
    setDraft(null);
  }

  function nudge(delta: number) {
    if (value == null) {
      // Primeiro toque parte da sugestão ou do mínimo (ex.: gols já marcados)
      onChange(suggestion ?? Math.max(min, delta));
      return;
    }
    const next = value + delta;
    onChange(next < min ? undefined : Math.min(max, next));
  }

  return (
    <div className={`${styles.stepper} ${value != null ? styles.stepperOn : ''}`}>
      <button type="button" onClick={() => nudge(-step)} disabled={value == null} aria-label={`Diminuir ${label}`}>
        −
      </button>
      <input
        inputMode="numeric"
        value={draft ?? value ?? ''}
        placeholder={suggestion != null ? String(suggestion) : '—'}
        onChange={e => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
        onBlur={commit}
        onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
        onFocus={e => e.currentTarget.select()}
        aria-label={label}
      />
      <button type="button" onClick={() => nudge(step)} aria-label={`Aumentar ${label}`}>
        +
      </button>
    </div>
  );
}

export default function MatchStatsStep({ teamName, opponentName, stats, onChange, auto }: Props) {
  const { possession } = stats;
  const filled = !!cleanMatchStats(stats);

  function setPossession(v: number | undefined) {
    onChange({ ...stats, possession: v == null ? undefined : Math.min(100, Math.max(0, v)) });
  }

  function setStat(side: Side, def: StatDef, value: number | undefined) {
    const next: MatchSideStats = { ...stats[side], [def.key]: value };
    // Finalizações totais nunca ficam abaixo das finalizações no gol
    if (value != null && def.key === 'shotsOnTarget' && (next.shots ?? 0) < value) next.shots = value;
    if (value != null && def.key === 'shots' && (next.shotsOnTarget ?? 0) > value) next.shotsOnTarget = value;
    onChange({ ...stats, [side]: next });
  }

  function minFor(side: Side, def: StatDef): number {
    const goals = side === 'team' ? auto.teamShotGoals : auto.opponentShotGoals;
    return def.key === 'shotsOnTarget' || def.key === 'shots' ? goals : 0;
  }

  function suggestionFor(side: Side, def: StatDef): number | undefined {
    if (def.key !== 'saves') return undefined;
    return side === 'team'
      ? derivedSaves(stats.opponent.shotsOnTarget, auto.opponentShotGoals)
      : derivedSaves(stats.team.shotsOnTarget, auto.teamShotGoals);
  }

  const accuracy = percent(stats.team.shotsOnTarget ?? 0, stats.team.shots ?? 0);
  const conversion = percent(auto.teamShotGoals, stats.team.shots ?? 0);
  const oppAccuracy = percent(stats.opponent.shotsOnTarget ?? 0, stats.opponent.shots ?? 0);
  const oppConversion = percent(auto.opponentShotGoals, stats.opponent.shots ?? 0);

  return (
    <div className={`${shared.card} ${styles.wrap}`}>
      <div className={styles.head}>
        <div>
          <h2 className={styles.title}>Dados da partida</h2>
          <p className={styles.hint}>
            Preencha só o que quiser. Campos vazios ficam fora das médias do time.
          </p>
        </div>
        <div className={styles.headRight}>
          <span className={styles.badge}>Opcional</span>
          {filled && (
            <button type="button" className={styles.ghost} onClick={() => onChange({ team: {}, opponent: {} })}>
              Limpar tudo
            </button>
          )}
        </div>
      </div>

      <div className={shared.sides}>
        <span className={shared.sideName}><i className={shared.dotUs} />{teamName}</span>
        <span className={shared.sideName}>{opponentName}<i className={shared.dotThem} /></span>
      </div>

      <div className={`${styles.possession} ${possession == null ? styles.possessionOff : ''}`}>
        <div className={styles.possessionNumbers}>
          <strong>{possession != null ? `${possession}%` : '—'}</strong>
          <span>Posse de bola</span>
          <strong>{possession != null ? `${100 - possession}%` : '—'}</strong>
        </div>
        <div className={styles.possessionBar}>
          <div className={styles.possessionUs} style={{ width: `${possession ?? 50}%` }} />
          <div className={styles.possessionThem} />
          <span className={styles.possessionThumb} style={{ left: `${possession ?? 50}%` }} />
          <input
            type="range"
            min={0}
            max={100}
            value={possession ?? 50}
            onChange={e => setPossession(Number(e.target.value))}
            onPointerUp={e => setPossession(Number(e.currentTarget.value))}
            aria-label={`Posse de bola de ${teamName}`}
          />
        </div>
        <div className={styles.possessionControls}>
          <button type="button" className={styles.ghost} onClick={() => setPossession((possession ?? 50) + 1)}>
            +1 nosso
          </button>
          {possession == null ? (
            <span>Arraste a barra para informar</span>
          ) : (
            <button type="button" className={styles.ghost} onClick={() => setPossession(undefined)}>
              Remover posse
            </button>
          )}
          <button type="button" className={styles.ghost} onClick={() => setPossession((possession ?? 50) - 1)}>
            +1 deles
          </button>
        </div>
      </div>

      {STAT_GROUPS.map(group => (
        <div key={group.title} className={styles.group}>
          <h3 className={shared.cardTitle}>{group.title}</h3>
          {group.stats.map(def => {
            const usShown = stats.team[def.key] ?? suggestionFor('team', def);
            const themShown = stats.opponent[def.key] ?? suggestionFor('opponent', def);
            const isAuto =
              (stats.team[def.key] == null && usShown != null) ||
              (stats.opponent[def.key] == null && themShown != null);
            return (
              <div key={def.key} className={styles.statRow}>
                <Stepper
                  label={`${def.label} de ${teamName}`}
                  value={stats.team[def.key]}
                  min={minFor('team', def)}
                  max={def.max}
                  suggestion={suggestionFor('team', def)}
                  onChange={v => setStat('team', def, v)}
                />
                <div className={styles.statMid}>
                  <span>
                    {def.label}{def.suffix ? ` (${def.suffix})` : ''}
                    {isAuto && <em className={styles.autoTag}>auto</em>}
                  </span>
                  <DualBar us={usShown} them={themShown} max={def.suffix === '%' ? 100 : undefined} />
                </div>
                <Stepper
                  label={`${def.label} de ${opponentName}`}
                  value={stats.opponent[def.key]}
                  min={minFor('opponent', def)}
                  max={def.max}
                  suggestion={suggestionFor('opponent', def)}
                  onChange={v => setStat('opponent', def, v)}
                />
              </div>
            );
          })}
        </div>
      ))}

      {(accuracy != null || oppAccuracy != null) && (
        <div className={styles.footBlock}>
          <h3 className={shared.cardTitle}>Calculado na hora</h3>
          <StatRow label="Pontaria (no gol)" us={accuracy ?? undefined} them={oppAccuracy ?? undefined} suffix="%" max={100} />
          <StatRow label="Conversão em gol" us={conversion ?? undefined} them={oppConversion ?? undefined} suffix="%" max={100} />
        </div>
      )}

      <div className={styles.footBlock}>
        <h3 className={shared.cardTitle}>Contabilizado do registro</h3>
        <StatRow label="Gols" us={auto.goalsFor} them={auto.goalsAgainst} />
        <StatRow label="Cartões amarelos" us={auto.yellow} them={auto.opponentYellow} />
        <StatRow label="Cartões vermelhos" us={auto.red} them={auto.opponentRed} />
        <StatRow label="Substituições" us={auto.subs} them={auto.opponentSubs} />
        <p className={styles.hint}>
          Do seu time: {auto.assists} assistência(s) e {auto.penaltyGoals} gol(s) de pênalti.
        </p>
      </div>
    </div>
  );
}
