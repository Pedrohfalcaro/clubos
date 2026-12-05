import { useState } from 'react';
import { useGame } from '../../../context/GameContext';
import type { MatchLocation, MatchSideStats, MatchStats } from '../../../types/Match';
import { dataColorVars } from '../../../utils/dataColors';
import {
  STAT_GROUPS,
  cleanMatchStats,
  derivedSaves,
  percent,
  type AutoMatchNumbers,
  type StatDef,
} from '../../../utils/matchDetailStats';
import { DualBar, SideNames, StatRow } from '../../../components/MatchStats/StatBar';
import shared from '../../../components/MatchStats/MatchStats.module.css';
import styles from './MatchStatsStep.module.css';

interface Props {
  teamName: string;
  opponentName: string;
  location: MatchLocation;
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

export default function MatchStatsStep({ teamName, opponentName, location, stats, onChange, auto }: Props) {
  const { state } = useGame();
  const { possession } = stats;
  // Mesmo lado do placar: jogando fora, o mandante (adversário) fica à esquerda
  const flip = location === 'away';
  const sides: [Side, Side] = flip ? ['opponent', 'team'] : ['team', 'opponent'];
  const nameOf = (side: Side) => (side === 'team' ? teamName : opponentName);
  const possessionOf = (side: Side) =>
    possession == null ? null : side === 'team' ? possession : 100 - possession;
  const leftShare = possessionOf(sides[0]) ?? 50;
  const fromLeft = (v: number) => (flip ? 100 - v : v);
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

  function stepper(side: Side, def: StatDef) {
    return (
      <Stepper
        label={`${def.label} de ${nameOf(side)}`}
        value={stats[side][def.key]}
        min={minFor(side, def)}
        max={def.max}
        suggestion={suggestionFor(side, def)}
        onChange={v => setStat(side, def, v)}
      />
    );
  }

  const accuracy = percent(stats.team.shotsOnTarget ?? 0, stats.team.shots ?? 0);
  const conversion = percent(auto.teamShotGoals, stats.team.shots ?? 0);
  const oppAccuracy = percent(stats.opponent.shotsOnTarget ?? 0, stats.opponent.shots ?? 0);
  const oppConversion = percent(auto.opponentShotGoals, stats.opponent.shots ?? 0);

  return (
    <div className={`${shared.card} ${styles.wrap}`} style={dataColorVars(state.team)}>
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

      <SideNames teamName={teamName} opponentName={opponentName} flip={flip} />

      <div className={`${styles.possession} ${possession == null ? styles.possessionOff : ''}`}>
        <div className={styles.possessionNumbers}>
          <strong>{possession != null ? `${possessionOf(sides[0])}%` : '—'}</strong>
          <span>Posse de bola</span>
          <strong>{possession != null ? `${possessionOf(sides[1])}%` : '—'}</strong>
        </div>
        <div className={styles.possessionBar}>
          <div className={flip ? styles.possessionThem : styles.possessionUs} style={{ width: `${leftShare}%` }} />
          <div className={`${flip ? styles.possessionUs : styles.possessionThem} ${styles.possessionRest}`} />
          <span className={styles.possessionThumb} style={{ left: `${leftShare}%` }} />
          <input
            type="range"
            min={0}
            max={100}
            value={leftShare}
            onChange={e => setPossession(fromLeft(Number(e.target.value)))}
            onPointerUp={e => setPossession(fromLeft(Number(e.currentTarget.value)))}
            aria-label={`Posse de bola de ${nameOf(sides[0])}`}
          />
        </div>
        <div className={styles.possessionControls}>
          <button type="button" className={styles.ghost} onClick={() => setPossession(fromLeft(leftShare + 1))}>
            +1 {nameOf(sides[0])}
          </button>
          {possession == null ? (
            <span>Arraste a barra para informar</span>
          ) : (
            <button type="button" className={styles.ghost} onClick={() => setPossession(undefined)}>
              Remover posse
            </button>
          )}
          <button type="button" className={styles.ghost} onClick={() => setPossession(fromLeft(leftShare - 1))}>
            +1 {nameOf(sides[1])}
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
                {stepper(sides[0], def)}
                <div className={styles.statMid}>
                  <span>
                    {def.label}{def.suffix ? ` (${def.suffix})` : ''}
                    {isAuto && <em className={styles.autoTag}>auto</em>}
                  </span>
                  <DualBar us={usShown} them={themShown} max={def.suffix === '%' ? 100 : undefined} flip={flip} />
                </div>
                {stepper(sides[1], def)}
              </div>
            );
          })}
        </div>
      ))}

      {(accuracy != null || oppAccuracy != null) && (
        <div className={styles.footBlock}>
          <h3 className={shared.cardTitle}>Calculado na hora</h3>
          <StatRow flip={flip} label="Pontaria (no gol)" us={accuracy ?? undefined} them={oppAccuracy ?? undefined} suffix="%" max={100} />
          <StatRow flip={flip} label="Conversão em gol" us={conversion ?? undefined} them={oppConversion ?? undefined} suffix="%" max={100} />
        </div>
      )}

      <div className={styles.footBlock}>
        <h3 className={shared.cardTitle}>Contabilizado do registro</h3>
        <StatRow flip={flip} label="Gols" us={auto.goalsFor} them={auto.goalsAgainst} />
        <StatRow flip={flip} label="Cartões amarelos" us={auto.yellow} them={auto.opponentYellow} />
        <StatRow flip={flip} label="Cartões vermelhos" us={auto.red} them={auto.opponentRed} />
        <StatRow flip={flip} label="Substituições" us={auto.subs} them={auto.opponentSubs} />
        <p className={styles.hint}>
          Do seu time: {auto.assists} assistência(s) e {auto.penaltyGoals} gol(s) de pênalti.
        </p>
      </div>
    </div>
  );
}
