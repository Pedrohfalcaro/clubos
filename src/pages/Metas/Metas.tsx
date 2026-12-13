/** Tudo o que o técnico deve entregar: diretoria, acordos de conversa e promessas. */
import { Link } from 'react-router-dom';
import { useGame } from '../../context/GameContext';
import type { BoardGoal } from '../../types/Board';
import type { ChatPromise } from '../../types/Chat';
import type { SeasonCompetition } from '../../types/Competition';
import { goalProgressRatio } from '../../utils/boardGoals';
import { DEMAND_DAYS, currentChats, playerThread, promiseProgress } from '../../utils/chat';
import { formatMoneyFull } from '../../utils/finance';
import styles from './Metas.module.css';

const GOAL_STATUS: Record<BoardGoal['status'], string> = {
  active: 'Em andamento',
  done: 'Concluída',
  exceeded: 'Superada',
  failed: 'Não concluída',
};

const PROMISE_STATUS: Record<ChatPromise['status'], string> = {
  open: 'Em andamento',
  kept: 'Cumprida',
  broken: 'Não cumprida',
  cancelled: 'Cancelada',
};

const br = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

function goalDetail(goal: BoardGoal, comp?: SeasonCompetition): string {
  if (goal.kind === 'league_position') return `Posição atual: ${comp?.currentPosition ?? '—'}º · Meta: ${goal.target}º`;
  return `Alvo: ${goal.target.toLocaleString('pt-BR')} · Progresso: ${goal.current.toLocaleString('pt-BR')}`;
}

function Item({
  title,
  detail,
  ratio,
  badge,
  tone,
  to,
}: {
  title: string;
  detail: string;
  ratio?: number | null;
  badge: string;
  tone: 'open' | 'good' | 'bad';
  to?: string;
}) {
  return (
    <li className={styles.item}>
      <div className={styles.itemTop}>
        <strong>{title}</strong>
        <span className={`${styles.badge} ${styles[tone]}`}>{badge}</span>
      </div>
      <span className={styles.detail}>{detail}</span>
      {ratio != null && (
        <div className={styles.bar}>
          <div style={{ width: `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%` }} />
        </div>
      )}
      {to && (
        <Link className={styles.link} to={to}>
          Abrir →
        </Link>
      )}
    </li>
  );
}

export default function Metas() {
  const { state } = useGame();
  if (!state.team) return <p className={styles.empty}>Metas disponíveis no modo técnico.</p>;

  const today = (state.currentDate ?? new Date().toISOString()).slice(0, 10);
  const chats = currentChats(state.livelife.chats, today);
  const nameOf = (threadId: string) =>
    state.players.find(p => playerThread(p.id) === threadId)?.name ?? 'Jogador';

  const goals = state.board.goals.filter(g => g.season === state.season);
  const demands = (chats.demands ?? []).filter(d => d.status === 'open');
  const open = chats.promises.filter(p => p.status === 'open');
  const boardDeals = open.filter(p => p.kind === 'wins');
  const playerDeals = open.filter(p => p.kind !== 'wins');
  const closed = chats.promises.filter(p => p.status === 'kept' || p.status === 'broken').slice(-6).reverse();

  const promiseItem = (promise: ChatPromise) => {
    const { done, games } = promiseProgress(promise, state.matches);
    const left = `${games} de ${promise.window} jogos disputados desde ${br(promise.createdAt)}`;
    const title =
      promise.kind === 'wins'
        ? `Vencer ${promise.need} de ${promise.window} jogos`
        : promise.kind === 'raise'
          ? `${nameOf(promise.threadId)}: salário de ${formatMoneyFull(promise.amount ?? 0)}`
          : `${nameOf(promise.threadId)}: jogar ${promise.need} de ${promise.window} jogos`;
    const detail =
      promise.kind === 'raise' ? `Ajuste no Elenco · ${left}` : `Feito: ${done} de ${promise.need} · ${left}`;
    return (
      <Item
        key={promise.id}
        title={title}
        detail={detail}
        ratio={promise.status === 'open' && promise.kind !== 'raise' ? done / promise.need : null}
        badge={PROMISE_STATUS[promise.status]}
        tone={promise.status === 'kept' ? 'good' : promise.status === 'broken' ? 'bad' : 'open'}
        to={promise.status === 'open' ? (promise.kind === 'raise' ? '/squad' : '/conversas') : undefined}
      />
    );
  };

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Metas</h1>
        <p className={styles.sub}>O que a diretoria cobra e o que você combinou nas conversas.</p>
      </header>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h2>Diretoria · temporada {state.season}</h2>
          <Link className={styles.link} to="/diretoria">
            Gerenciar na Diretoria →
          </Link>
        </div>
        {goals.length === 0 ? (
          <p className={styles.empty}>Nenhuma meta definida para esta temporada.</p>
        ) : (
          <ul className={styles.list}>
            {goals.map(goal => (
              <Item
                key={goal.id}
                title={goal.label}
                detail={goalDetail(goal, state.seasonCompetitions.find(c => c.id === goal.competitionId))}
                ratio={goal.status === 'active' ? goalProgressRatio(goal) : null}
                badge={GOAL_STATUS[goal.status]}
                tone={goal.status === 'failed' ? 'bad' : goal.status === 'active' ? 'open' : 'good'}
              />
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section}>
        <h2>Combinado com a diretoria</h2>
        {boardDeals.length === 0 ? (
          <p className={styles.empty}>Nenhum acordo em aberto.</p>
        ) : (
          <ul className={styles.list}>{boardDeals.map(promiseItem)}</ul>
        )}
      </section>

      <section className={styles.section}>
        <h2>Promessas aos jogadores</h2>
        {playerDeals.length === 0 && demands.length === 0 ? (
          <p className={styles.empty}>Nenhuma promessa em aberto.</p>
        ) : (
          <ul className={styles.list}>
            {demands.map(d => (
              <Item
                key={d.id}
                title={`${nameOf(playerThread(d.playerId))}: ${d.kind === 'raise' ? 'pede aumento' : `proposta de ${d.club}`}`}
                detail={`${formatMoneyFull(d.amount)} por mês · responda em até ${DEMAND_DAYS} dias de ${br(d.createdAt)}`}
                badge="Esperando você"
                tone="open"
                to="/conversas"
              />
            ))}
            {playerDeals.map(promiseItem)}
          </ul>
        )}
      </section>

      {closed.length > 0 && (
        <section className={styles.section}>
          <h2>Últimas resolvidas</h2>
          <ul className={styles.list}>{closed.map(promiseItem)}</ul>
        </section>
      )}
    </div>
  );
}
