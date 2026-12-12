import { useNavigate } from 'react-router-dom';
import type { WeeklyRecap } from '../../types/Recap';
import styles from './WeeklyRecap.module.css';

const fmtDay = (iso: string) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
const money = (n: number) => `${n < 0 ? '-' : ''}R$ ${Math.abs(Math.round(n)).toLocaleString('pt-BR')}`;
const tone = (n: number) => (n > 0 ? styles.up : n < 0 ? styles.down : '');
const RESULT_LABEL = { win: 'V', draw: 'E', loss: 'D' } as const;

export default function RecapView({ recap, compact }: { recap: WeeklyRecap; compact?: boolean }) {
  const navigate = useNavigate();
  return (
    <div className={styles.recap}>
      <p className={styles.range}>
        {fmtDay(recap.from)} a {fmtDay(recap.to)}
        {recap.aiWritten && <span className={styles.aiTag}>escrito pela IA</span>}
      </p>
      <p className={styles.lead}>{recap.lead}</p>
      {recap.highlight && <p className={styles.highlight}>{recap.highlight}</p>}

      <div className={styles.kpis}>
        <div>
          <span>Moral do elenco</span>
          <strong>{recap.moraleNow}</strong>
          <em className={tone(recap.moraleDelta)}>{signed(recap.moraleDelta)}</em>
        </div>
        <div>
          <span>Caixa</span>
          <strong>{money(recap.balanceNow)}</strong>
          <em className={tone(recap.balanceDelta)}>{money(recap.balanceDelta)}</em>
        </div>
        <div>
          <span>Diretoria</span>
          <em className={tone(recap.boardDelta)}>{signed(recap.boardDelta)}</em>
        </div>
        <div>
          <span>Torcida</span>
          <em className={tone(recap.supporterDelta)}>{signed(recap.supporterDelta)}</em>
        </div>
        <div>
          <span>Mídia</span>
          <em className={tone(recap.mediaDelta)}>{signed(recap.mediaDelta)}</em>
        </div>
      </div>

      {recap.results.length > 0 && (
        <ul className={styles.results}>
          {recap.results.map(r => (
            <li key={`${r.date}-${r.opponent}`}>
              <span className={`${styles.badge} ${styles[`badge_${r.result}`]}`}>{RESULT_LABEL[r.result]}</span>
              <span>
                {r.goalsFor}x{r.goalsAgainst} {r.opponent}
              </span>
              <small>{r.competition}</small>
            </li>
          ))}
        </ul>
      )}

      {!compact && recap.headlines.length > 0 && (
        <div className={styles.block}>
          <h4>Manchetes da semana</h4>
          <ul>
            {recap.headlines.map(h => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
      )}

      {recap.pending.length > 0 && (
        <div className={styles.block}>
          <h4>Pendências</h4>
          <div className={styles.pendings}>
            {recap.pending.map(p => (
              <button key={p.label} type="button" className={styles.pending} onClick={() => navigate(p.to)}>
                {p.label} <span aria-hidden>›</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!compact && recap.focus && recap.focus.length > 0 && (
        <div className={styles.block}>
          <h4>Foco da próxima semana</h4>
          <ul>
            {recap.focus.map(f => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
