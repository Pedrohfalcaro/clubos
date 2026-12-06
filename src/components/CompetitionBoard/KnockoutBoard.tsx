import { useState } from 'react';
import TeamCrest from '../TeamCrest/TeamCrest';
import TeamNameInput from '../TeamCrest/TeamNameInput';
import { useGame } from '../../context/GameContext';
import type { Bracket, SeasonCompetition } from '../../types/Competition';
import type { SocialPost } from '../../types/Social';
import {
  BRACKET_SIZES,
  createBracket,
  fillOpenPhase,
  roundInfo,
  setBracketTeam,
  setBracketWinner,
  userBracketTie,
} from '../../utils/bracket';
import { advanceKnockoutPhase } from '../../utils/competitionEngine';
import { knockoutHeadline } from '../../utils/competitionHeadlines';
import { formatMoney, newLedgerEntry } from '../../utils/finance';
import { latestTie } from '../../utils/ties';
import { shootoutScore } from '../../utils/shootout';
import styles from './CompetitionBoard.module.css';

interface Props {
  comp: SeasonCompetition;
  matchId?: string;
  /** Adversário da partida recém-jogada, para montar o chaveamento já preenchido. */
  opponent?: string;
  onNews?: (news: SocialPost) => void;
}

export default function KnockoutBoard({ comp, matchId, opponent, onNews }: Props) {
  const { state, updateCompetition, addSocialPost, applyLedger } = useGame();
  const teamName = state.team?.name ?? 'Meu clube';
  const phases = comp.knockoutPhases ?? [];
  const bracket = comp.bracket;
  const [editing, setEditing] = useState<boolean | null>(null);
  const [message, setMessage] = useState('');

  const save = (next: Bracket) => updateCompetition(comp.id, { bracket: next, knockoutStarted: true });

  if (!bracket) {
    const openPhase = phases.find(p => !p.advanced);
    const rival = opponent ?? openPhase?.opponent ?? '';
    return (
      <div className={styles.board}>
        <p className={styles.hint}>Monte o chaveamento. Em que fase ele começa?</p>
        <div className={styles.modes}>
          {BRACKET_SIZES.map(size => (
            <button
              key={size.teams}
              type="button"
              className={styles.mode}
              onClick={() => {
                save(createBracket(size.teams, teamName, rival, phases.filter(p => p.advanced).length));
                setEditing(true);
              }}
            >
              {size.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const isEditing = editing ?? bracket.rounds[0].some(t => !t.home || !t.away);
  const mine = userBracketTie(bracket, teamName);
  const pending = mine && !mine.tie.winner && mine.opponent ? mine : null;
  const played = pending ? latestTie(state.matches, comp.name, state.season, pending.opponent) : null;
  const shootout = (played?.second ?? played?.first)?.shootout;
  const penalties = shootout ? shootoutScore(shootout) : null;
  const currency = state.finance.currency;
  const prize = state.finance.prizeTable[comp.name] ?? {};

  function resolveMine(winner: 'us' | 'them') {
    if (!bracket || !mine) return;
    const { round, index, side } = mine;
    const next = setBracketWinner(bracket, round, index, winner === 'us' ? side : side === 'home' ? 'away' : 'home');
    const isFinal = round === bracket.rounds.length - 1;
    const info = roundInfo(bracket.rounds[round].length);
    const nextRound = isFinal ? undefined : roundInfo(bracket.rounds[round + 1].length);
    let knockoutPhases = phases;

    // Só premia se esta fase ainda não foi avançada pela lista de fases
    if (phases.filter(p => p.advanced).length <= bracket.offset + round) {
      const confirmed =
        played?.complete && (played.winner === winner || played.aggregate.for === played.aggregate.against)
          ? played
          : null;
      const result = advanceKnockoutPhase(
        fillOpenPhase(phases, { opponent: mine.opponent, winner, played: confirmed, round: info, isFinal }),
        prize,
      );
      if ('error' in result) {
        setMessage(result.error);
        return;
      }
      knockoutPhases = result.phases.map(p =>
        !p.advanced && nextRound ? { ...p, name: nextRound.name, stage: nextRound.stage } : p,
      );
      const date = (state.currentDate ?? new Date().toISOString()).slice(0, 10);
      if (result.prizeAmount > 0) {
        const kind = result.prizeKind === 'champion' ? 'campeão' : 'eliminatória';
        applyLedger(
          newLedgerEntry('prize', result.prizeAmount, `Premiação ${kind} · ${comp.name}`, state.season, undefined, date),
        );
      }
      setMessage(
        result.prizeAmount > 0
          ? `${result.message} (+${formatMoney(result.prizeAmount, currency)})`
          : result.message,
      );
      const news = knockoutHeadline({
        team: teamName,
        competition: comp.name,
        date,
        matchId,
        opponent: mine.opponent,
        round: info.name,
        next: nextRound?.name,
        outcome: result.champion ? 'champion' : result.eliminated ? 'eliminated' : 'advanced',
      });
      addSocialPost(news);
      onNews?.(news);
    }
    updateCompetition(comp.id, { bracket: next, knockoutPhases, knockoutStarted: true });
  }

  function pick(round: number, index: number, side: 'home' | 'away') {
    if (!bracket) return;
    if (pending && pending.round === round && pending.index === index) {
      resolveMine(side === pending.side ? 'us' : 'them');
    } else if (!(mine && mine.round === round && mine.index === index)) {
      save(setBracketWinner(bracket, round, index, side));
    }
  }

  const champion = bracket.rounds[bracket.rounds.length - 1][0];

  return (
    <div className={styles.board}>
      {pending && (
        <div className={styles.myTie}>
          <span className={styles.roundName}>{roundInfo(bracket.rounds[pending.round].length).name}</span>
          <div className={styles.versus}>
            <TeamCrest name={teamName} size={40} />
            <strong>{played ? `${played.aggregate.for} × ${played.aggregate.against}` : '×'}</strong>
            <TeamCrest name={pending.opponent} size={40} />
          </div>
          <span>
            {teamName} × {pending.opponent}
            {played?.twoLegged ? ' · agregado' : ''}
            {penalties ? ` · ${penalties.us}×${penalties.them} nos pênaltis` : ''}
          </span>
          {played && !played.complete ? (
            <p className={styles.hint}>Falta o jogo de volta.</p>
          ) : played?.winner ? (
            <button type="button" className={styles.primary} onClick={() => resolveMine(played.winner!)}>
              {played.winner === 'us' ? 'Avançar de fase' : 'Confirmar eliminação'}
            </button>
          ) : (
            <div className={styles.choice}>
              <button type="button" className={styles.primary} onClick={() => resolveMine('us')}>
                Passamos
              </button>
              <button type="button" className={styles.ghost} onClick={() => resolveMine('them')}>
                Caímos
              </button>
            </div>
          )}
        </div>
      )}
      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}

      <div className={styles.bracketHead}>
        <p className={styles.hint}>
          {isEditing ? 'Preencha os confrontos.' : 'Toque no time que passou para levá-lo à próxima fase.'}
        </p>
        <button type="button" className={styles.ghost} onClick={() => setEditing(!isEditing)}>
          {isEditing ? 'Concluir edição' : 'Editar times'}
        </button>
        <button
          type="button"
          className={styles.ghost}
          onClick={() => {
            if (window.confirm('Apagar o chaveamento e montar outro?')) {
              updateCompetition(comp.id, { bracket: undefined });
              setEditing(null);
              setMessage('');
            }
          }}
        >
          Refazer
        </button>
      </div>

      <div className={styles.bracket}>
        {bracket.rounds.map((ties, round) => (
          <div key={round} className={styles.round}>
            <span className={styles.roundName}>{roundInfo(ties.length).name}</span>
            <div className={styles.ties}>
              {ties.map((tie, index) => (
                <div key={tie.id} className={styles.tie}>
                  {(['home', 'away'] as const).map(side =>
                    isEditing ? (
                      <TeamNameInput
                        key={side}
                        value={tie[side]}
                        placeholder="Time"
                        label={`${roundInfo(ties.length).name}, jogo ${index + 1}`}
                        onChange={name => save(setBracketTeam(bracket, round, index, side, name))}
                      />
                    ) : (
                      <button
                        key={side}
                        type="button"
                        disabled={!tie[side]}
                        className={[
                          styles.slot,
                          tie.winner === side ? styles.slotWin : '',
                          tie.winner && tie.winner !== side ? styles.slotOut : '',
                          tie[side] && tie[side].toLowerCase() === teamName.toLowerCase() ? styles.slotUser : '',
                        ].join(' ')}
                        onClick={() => pick(round, index, side)}
                      >
                        {tie[side] ? <TeamCrest name={tie[side]} size={20} /> : null}
                        <span>{tie[side] || 'A definir'}</span>
                      </button>
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {champion.winner && (
          <div className={styles.champion}>
            <TeamCrest name={champion[champion.winner]} size={56} />
            <strong>{champion[champion.winner]}</strong>
            <span>Campeão</span>
          </div>
        )}
      </div>
    </div>
  );
}
