import { useEffect, useRef, useState } from 'react';
import styles from './TeamData.module.css';

export interface ColumnDatum {
  key: string;
  label: string;
  title: string;
  a: number;
  b: number;
}

/** Colunas lado a lado, uma escala só, com leitura no hover/foco. */
export function PairColumns({
  data,
  aName,
  bName,
  sameSide,
}: {
  data: ColumnDatum[];
  aName: string;
  bName: string;
  /** As duas séries são nossas: usa a nossa cor em dois tons em vez da cor do adversário. */
  sameSide?: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.flatMap(d => [d.a, d.b]));
  const every = Math.ceil(data.length / 7);
  const current = active != null ? data[active] : undefined;

  return (
    <div className={styles.chart}>
      <div className={styles.legend}>
        <span><i className={sameSide ? styles.dotSoft : styles.dotUs} />{aName}</span>
        <span><i className={sameSide ? styles.dotUs : styles.dotThem} />{bName}</span>
      </div>
      <p className={styles.readout} aria-live="polite">
        {current ? `${current.title} — ${aName}: ${current.a} · ${bName}: ${current.b}` : 'Passe o mouse ou toque nas colunas'}
      </p>
      <div className={styles.plotRow}>
        <div className={styles.yAxis} aria-hidden>
          <span>{max}</span>
          <span>0</span>
        </div>
        <div className={styles.columns} onMouseLeave={() => setActive(null)}>
          {data.map((d, i) => (
            <button
              type="button"
              key={d.key}
              className={`${styles.column} ${active === i ? styles.columnOn : ''}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              aria-label={`${d.title} — ${aName}: ${d.a}, ${bName}: ${d.b}`}
            >
              <span className={sameSide ? styles.barSoft : styles.barUs} style={{ height: `${(d.a / max) * 100}%` }} />
              <span className={sameSide ? styles.barUs : styles.barThem} style={{ height: `${(d.b / max) * 100}%` }} />
            </button>
          ))}
        </div>
      </div>
      <div className={styles.xAxis} aria-hidden>
        {data.map((d, i) => (
          <span key={d.key}>{i % every === 0 ? d.label : ''}</span>
        ))}
      </div>
    </div>
  );
}

export interface LinePoint {
  key: string;
  title: string;
  value: number;
}

// Cores em atributos (não em CSS): a exportação em PDF não leva as classes para dentro do SVG
const GRID = '#2a2838';
const REFERENCE = '#5b5970';
const MUTED = '#8b8a93';
const INK = '#f0eef5';
const SURFACE = '#1a1925';

/** Linha de 0 a 100% com referência em 50% e crosshair. */
export function PercentLine({ points, color }: { points: LinePoint[]; color: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const H = 180;
  const left = 38;
  const right = 46;
  const inner = Math.max(0, width - left - right);
  const last = points.length - 1;
  const x = (i: number) => left + (last > 0 ? (i / last) * inner : inner / 2);
  const y = (v: number) => 10 + (1 - v / 100) * (H - 20);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ');
  // O recorte pode encolher com o ponteiro parado
  const shown = active != null && active <= last ? active : last;

  function track(clientX: number) {
    const box = ref.current!.getBoundingClientRect();
    const t = inner ? (clientX - box.left - left) / inner : 0;
    setActive(Math.min(last, Math.max(0, Math.round(t * last))));
  }

  if (!points.length) return null;

  return (
    <div className={styles.chart}>
      <p className={styles.readout} aria-live="polite">
        {points[shown].title}: {points[shown].value}%
      </p>
      <div
        ref={ref}
        onPointerMove={e => track(e.clientX)}
        onPointerDown={e => track(e.clientX)}
        onPointerLeave={() => setActive(null)}
      >
        <svg width="100%" height={H} role="img" aria-label={`Evolução em ${points.length} partidas`}>
          {width > 0 && (
            <>
              {[0, 50, 100].map(v => (
                <g key={v}>
                  <line x1={left} x2={left + inner} y1={y(v)} y2={y(v)} stroke={v === 50 ? REFERENCE : GRID} />
                  <text x={left - 6} y={y(v) + 4} textAnchor="end" fill={MUTED} fontSize={11}>{v}%</text>
                </g>
              ))}
              {last > 0 && <path d={`${line} L${x(last)},${y(0)} L${x(0)},${y(0)} Z`} fill={color} fillOpacity={0.12} />}
              <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {active != null && <line x1={x(shown)} x2={x(shown)} y1={y(100)} y2={y(0)} stroke={MUTED} />}
              <circle cx={x(shown)} cy={y(points[shown].value)} r={5} fill={color} stroke={SURFACE} strokeWidth={2} />
              <text x={x(last) + 10} y={y(points[last].value) + 4} fill={INK} fontSize={12} fontWeight={700}>{points[last].value}%</text>
            </>
          )}
        </svg>
      </div>
    </div>
  );
}
