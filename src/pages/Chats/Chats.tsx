import { useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { isAiOn, loadAiSettings } from '../../ai/aiSettings';
import { generateChatReply } from '../../ai/chatAi';
import { boardDossier, playerDossier } from '../../ai/chatContext';
import { describeAiError } from '../../ai/pressRoom';
import type { ChatDemand, ChatJudgement } from '../../types/Chat';
import {
  BOARD_THREADS,
  PER_PERSON_QUOTA,
  WEEK_QUOTA,
  boardDecision,
  currentChats,
  hasEffectLeft,
  playerThread,
} from '../../utils/chat';
import {
  boardSuggestions,
  demandOptions,
  guessJudgement,
  playerSuggestions,
  templateReply,
  templateVerdictReply,
  type ChatSuggestion,
  type DemandOption,
} from '../../utils/chatTemplates';
import { formatMoneyFull, wageBill } from '../../utils/finance';
import { temperOf } from '../../utils/personality';
import Avatar from '../Social/Avatar';
import styles from './Chats.module.css';

type Tab = 'squad' | 'board';
type Filter = 'all' | 'low' | 'injured' | 'unread';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'low', label: 'Moral baixa' },
  { id: 'injured', label: 'Lesionados' },
  { id: 'unread', label: 'Não lidas' },
];

/** Sem IA, um respiro antes da resposta, para parecer que estão digitando. */
const typingPause = () => new Promise(resolve => setTimeout(resolve, 700 + Math.random() * 700));

export default function Chats() {
  const { state, sendChat, replyChat, readChat, answerChatDemand } = useGame();
  const today = (state.currentDate ?? new Date().toISOString()).slice(0, 10);
  const chats = currentChats(state.livelife.chats, today);
  const [tab, setTab] = useState<Tab>(() =>
    chats.unread.some(id => id.startsWith('board:')) && !chats.unread.some(id => id.startsWith('player:'))
      ? 'board'
      : 'squad',
  );
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const squad = useMemo(
    () =>
      state.players
        .filter(p => p.status !== 'Aposentado' && p.status !== 'Emprestado')
        .filter(p => {
          if (filter === 'low') return (p.morale ?? 70) < 50;
          if (filter === 'injured') return p.availability === 'lesionado';
          if (filter === 'unread') return chats.unread.includes(playerThread(p.id));
          return true;
        })
        .sort(
          (a, b) =>
            Number(chats.unread.includes(playerThread(b.id))) - Number(chats.unread.includes(playerThread(a.id))) ||
            (a.morale ?? 70) - (b.morale ?? 70),
        ),
    [state.players, filter, chats.unread],
  );

  const player = selected?.startsWith('player:')
    ? state.players.find(p => playerThread(p.id) === selected)
    : undefined;
  const director = BOARD_THREADS.find(t => t.id === selected);
  const messages = selected ? chats.threads[selected] ?? [] : [];
  const unreadSelected = !!selected && chats.unread.includes(selected);

  useEffect(() => {
    if (selected && unreadSelected) readChat(selected);
  }, [selected, unreadSelected, readChat]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length, busy, selected]);

  if (!state.team) {
    return <p className={styles.empty}>Conversas disponíveis no modo técnico.</p>;
  }

  const left = Math.max(0, WEEK_QUOTA - chats.week.effective);
  const effectHere = !!selected && hasEffectLeft(chats, selected);
  const demand = player ? chats.demands?.find(d => d.playerId === player.id && d.status === 'open') : undefined;
  const temperHint = player ? temperOf(player.personality).hint : '';
  const suggestions: ChatSuggestion[] = player
    ? playerSuggestions(player.morale ?? 70)
    : director
      ? boardSuggestions(state.team.boardConfidence)
      : [];

  async function decide(target: ChatDemand, option: DemandOption) {
    const threadId = selected;
    const team = state.team;
    if (!threadId || !team || !player || busy) return;
    const history = chats.threads[threadId] ?? [];
    setError('');
    setBusy(threadId);
    sendChat(threadId, option.text);

    let reply = '';
    const ai = loadAiSettings();
    if (isAiOn(ai)) {
      try {
        const dossier = playerDossier({
          team,
          managerName: state.manager?.name ?? 'o técnico',
          matches: state.matches,
          promises: chats.promises.filter(p => p.threadId === threadId),
          player,
          demand: target,
        });
        const out = await generateChatReply(ai, {
          dossier,
          history,
          message: option.text,
          hasEffect: true,
          verdict: option.label,
        });
        reply = out.reply;
      } catch (e) {
        setError(`${describeAiError(e)} Usei uma resposta pronta.`);
      }
    } else {
      await typingPause();
    }
    answerChatDemand(target.id, option.choice, reply || templateVerdictReply(option.choice));
    setBusy(null);
  }

  async function send(text: string, preset?: ChatJudgement) {
    const message = text.trim();
    const threadId = selected;
    const team = state.team;
    if (!message || !threadId || !team || busy) return;
    const isBoard = !!director;
    const hasEffect = hasEffectLeft(chats, threadId);
    const bill = wageBill(state.players);
    const ctx = { boardConfidence: team.boardConfidence, wageBill: bill, season: state.season };
    const history = chats.threads[threadId] ?? [];
    const promises = chats.promises.filter(p => p.threadId === threadId);

    setDraft('');
    setError('');
    setBusy(threadId);
    sendChat(threadId, message);

    let out: { reply: string; judgement: ChatJudgement } | null = null;
    const ai = loadAiSettings();
    if (isAiOn(ai)) {
      try {
        const common = {
          team,
          managerName: state.manager?.name ?? 'o técnico',
          matches: state.matches,
          promises,
        };
        let decisions: string | undefined;
        if (isBoard) {
          decisions = hasEffect
            ? (['funds', 'patience'] as const)
                .map(request => {
                  const d = boardDecision(request, chats, ctx)!;
                  return `- ${request === 'funds' ? 'verba/contratações' : 'prazo/voto de confiança'}: ${d.approved ? 'APROVADO' : 'NEGADO'} (${d.reason})`;
                })
                .join('\n')
            : '- qualquer pedido: não aprove nem negue formalmente agora, desconverse com naturalidade';
        }
        out = await generateChatReply(ai, {
          dossier: player
            ? playerDossier({
                ...common,
                player,
                demand,
                events: state.pulse.history.filter(e => e.atletaId === player.id).slice(0, 2),
              })
            : boardDossier({
                ...common,
                role: director!.role,
                balance: state.finance.balance,
                wageBill: bill,
                goals: state.board.goals.filter(g => g.season === state.season).map(g => g.label),
              }),
          history,
          message,
          hasEffect,
          decisions,
        });
        // Nas sugestões, o pedido e a promessa são os do botão, sem depender da leitura da IA
        if (preset) {
          out.judgement = {
            ...out.judgement,
            request: preset.request,
            promiseMinutes: preset.promiseMinutes,
          };
        }
        if (!isBoard) out.judgement.request = 'none';
      } catch (e) {
        setError(`${describeAiError(e)} Usei uma resposta pronta.`);
      }
    } else {
      await typingPause();
    }
    if (!out) {
      const judgement = preset ?? guessJudgement(message, isBoard);
      const decision = isBoard && hasEffect ? boardDecision(judgement.request, chats, ctx) : null;
      out = { reply: templateReply(judgement, isBoard, decision), judgement };
    }
    replyChat(threadId, out.reply, out.judgement);
    setBusy(null);
  }

  const lastText = (threadId: string) => {
    const list = chats.threads[threadId];
    return list?.[list.length - 1]?.text;
  };

  const contact = (threadId: string, name: string, sub: string, morale?: number) => (
    <button
      key={threadId}
      type="button"
      className={`${styles.contact} ${selected === threadId ? styles.contactOn : ''}`}
      onClick={() => {
        setSelected(threadId);
        setError('');
        setDraft('');
      }}
    >
      <Avatar name={name} size="md" />
      <span className={styles.contactText}>
        <strong>{name}</strong>
        <small>{lastText(threadId) ?? sub}</small>
      </span>
      {morale != null && (
        <span className={`${styles.morale} ${morale < 50 ? styles.low : morale >= 75 ? styles.high : ''}`}>
          {morale}
        </span>
      )}
      {chats.unread.includes(threadId) && <span className={styles.dot} aria-label="Não lida" />}
    </button>
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Conversas</h1>
          <p className={styles.sub}>Mensagens com o elenco e a diretoria.</p>
        </div>
        <div className={styles.quota} title={`Até ${PER_PERSON_QUOTA} por pessoa na semana`}>
          <span>Conversas com efeito nesta semana</span>
          <strong>
            {left}/{WEEK_QUOTA}
          </strong>
        </div>
      </header>

      <div className={`${styles.layout} ${selected ? styles.hasChat : ''}`}>
        <aside className={styles.side}>
          <div className={styles.tabs} role="tablist">
            {(['squad', 'board'] as const).map(t => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={`${styles.tab} ${tab === t ? styles.tabOn : ''}`}
                onClick={() => setTab(t)}
              >
                {t === 'squad' ? 'Elenco' : 'Diretoria'}
              </button>
            ))}
          </div>
          {tab === 'squad' && (
            <div className={styles.filters}>
              {FILTERS.map(f => (
                <button
                  key={f.id}
                  type="button"
                  className={`${styles.chip} ${filter === f.id ? styles.chipOn : ''}`}
                  onClick={() => setFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
          <div className={styles.contacts}>
            {tab === 'squad'
              ? squad.map(p => contact(playerThread(p.id), p.name, `${p.position} · ${p.status}`, p.morale ?? 70))
              : BOARD_THREADS.map(t => contact(t.id, t.name, 'Diretoria'))}
            {tab === 'squad' && squad.length === 0 && <p className={styles.empty}>Ninguém neste filtro.</p>}
          </div>
        </aside>

        <section className={styles.chat}>
          {!player && !director ? (
            <p className={styles.empty}>Escolha alguém para conversar.</p>
          ) : (
            <>
              <header className={styles.chatHead}>
                <button type="button" className={styles.back} onClick={() => setSelected(null)}>
                  ‹ Voltar
                </button>
                <Avatar name={player?.name ?? director!.name} size="md" />
                <div>
                  <strong>{player?.name ?? director!.name}</strong>
                  <small>
                    {player
                      ? `${player.position} · moral ${player.morale ?? 70}${player.personality ? ` · ${player.personality}` : ''}${temperHint ? ` (${temperHint})` : ''}`
                      : `Confiança da diretoria ${state.team.boardConfidence}`}
                  </small>
                </div>
                <span className={`${styles.effectTag} ${effectHere ? '' : styles.effectOff}`}>
                  {effectHere ? 'Conta para o clube' : 'Só resenha nesta semana'}
                </span>
              </header>

              {chats.promises
                .filter(p => p.threadId === selected && p.status === 'open')
                .map(p => (
                  <p key={p.id} className={styles.promise}>
                    {p.kind === 'raise'
                      ? `Promessa em aberto: salário de ${formatMoneyFull(p.amount ?? 0)} em até ${p.window} jogos (ajuste no Elenco).`
                      : p.kind === 'minutes'
                      ? `Promessa em aberto: jogar ${p.need} dos ${p.window} jogos a partir de ${p.createdAt.split('-').reverse().join('/')}.`
                      : `Meta em aberto: ${p.need} vitórias em ${p.window} jogos a partir de ${p.createdAt.split('-').reverse().join('/')}.`}
                  </p>
                ))}

              <div className={styles.messages} aria-live="polite">
                {messages.length === 0 && <p className={styles.empty}>Nenhuma mensagem ainda. Puxe o assunto.</p>}
                {messages.map(m => (
                  <div key={m.id} className={`${styles.msg} ${styles[`msg_${m.from}`]}`}>
                    {m.text}
                  </div>
                ))}
                {busy === selected && (
                  <div className={styles.typing} role="status">
                    <span /> <span /> <span />
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {error && <p className={styles.error}>{error}</p>}

              {demand && (
                <div className={styles.demand}>
                  <p>
                    {demand.kind === 'raise' ? 'Pedido de aumento' : `Proposta de ${demand.club}`}:{' '}
                    <strong>{formatMoneyFull(demand.amount)}</strong> por mês (hoje {formatMoneyFull(player!.salary ?? 0)}).
                  </p>
                  <div>
                    {demandOptions(demand).map(option => (
                      <button
                        key={option.choice}
                        type="button"
                        className={styles.chip}
                        disabled={!!busy}
                        title={option.text}
                        onClick={() => void decide(demand, option)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className={styles.suggestions}>
                {suggestions.map(s => (
                  <button
                    key={s.label}
                    type="button"
                    className={styles.chip}
                    disabled={!!busy}
                    title={s.text}
                    onClick={() => void send(s.text, s.judgement)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <form
                className={styles.composer}
                onSubmit={e => {
                  e.preventDefault();
                  void send(draft);
                }}
              >
                <input
                  value={draft}
                  maxLength={300}
                  placeholder="Escreva com as suas palavras…"
                  onChange={e => setDraft(e.target.value)}
                />
                <button type="submit" disabled={!!busy || !draft.trim()}>
                  Enviar
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
