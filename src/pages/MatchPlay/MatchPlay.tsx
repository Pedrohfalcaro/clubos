import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import FormationField from '../../components/FormationField/FormationField';
import FormationPicker from '../../components/FormationPicker/FormationPicker';
import { useGame } from '../../context/GameContext';
import type {
  SubstitutionEvent,
  TeamGoalEntry,
  TeamCardEntry,
  OpponentGoalEntry,
  OpponentCardEntry,
  OpponentSubEntry,
  TeamInjuryEntry,
  MatchStats,
} from '../../types/Match';
import type {
  FormationKey,
  FormationSlot,
  TacticsDraft,
} from '../../types/Tactics';
import { getHomeAway } from '../../utils/matchStats';
import {
  getFormationPreset,
  isLineupComplete,
  lineupWarnings,
  remapFormation,
  resolveTactics,
} from '../../utils/formations';
import { isPlayerBlockedFromLineup, sortByPosition } from '../../types/Player';
import type { Player } from '../../types/Player';
import { defaultMinute, uid } from '../../utils/matchEvents';
import {
  buildAssistEvents,
  buildCardEvents,
  buildGoalEvents,
  isOpponentGoalsValid,
  isTeamGoalsValid,
  opponentGoalsText,
  syncTeamGoalsCount,
} from '../../utils/matchPlayHelpers';
import { DEFAULT_PRIMARY, DEFAULT_SECONDARY } from '../../utils/clubColors';
import { kitForLocation, resolveKits } from '../../types/Kit';
import KitChooser from '../../components/KitEditor/KitChooser';
import MatchSummaryStep, { buildRatingsArray } from './MatchSummaryStep';
import MatchResultStep, { areInjuriesValid, isResultStepValid } from './MatchResultStep';
import ScoreStep from './steps/ScoreStep';
import TeamGoalsStep from './steps/TeamGoalsStep';
import OpponentGoalsStep from './steps/OpponentGoalsStep';
import PathChoiceStep from './steps/PathChoiceStep';
import EventsStep from './steps/EventsStep';
import MatchRecapStep from './steps/MatchRecapStep';
import MatchStatsStep from './steps/MatchStatsStep';
import ShootoutStep from './steps/ShootoutStep';
import { findCompetition } from '../../utils/competitions';
import { needsShootout } from '../../utils/ties';
import { emptyShootout, shootoutWinner } from '../../utils/shootout';
import CopyMatchButton from '../../components/CopyMatchButton/CopyMatchButton';
import MatchStatsComparison from '../../components/MatchStats/MatchStatsComparison';
import { autoMatchNumbers, cleanMatchStats } from '../../utils/matchDetailStats';
import LineupReactionPanel from '../../components/LineupReaction/LineupReactionPanel';
import { careerMemory } from '../../ai/chronicle';
import { isAiOn, loadAiSettings } from '../../ai/aiSettings';
import { aiReaction, templateReaction, type LineupInput, type LineupReaction } from '../../ai/lineupReaction';
import { newSocialPost } from '../../types/Social';
import { pickFanDemand } from '../../utils/fanDemand';
import styles from './MatchPlay.module.css';

type Step =
  | 'lineup'
  | 'score'
  | 'teamGoals'
  | 'pathChoice'
  | 'opponentGoals'
  | 'events'
  | 'shootout'
  | 'ratings'
  | 'stats'
  | 'recap';

const STEP_ORDER: Step[] = [
  'lineup',
  'score',
  'teamGoals',
  'pathChoice',
  'opponentGoals',
  'events',
  'shootout',
  'ratings',
  'stats',
  'recap',
];

function stepLabel(step: Step): string {
  switch (step) {
    case 'lineup':
      return 'Escalação';
    case 'score':
      return 'Placar';
    case 'teamGoals':
      return 'Gols';
    case 'pathChoice':
      return 'Próximo';
    case 'opponentGoals':
      return 'Adversário';
    case 'events':
      return 'Incidências';
    case 'shootout':
      return 'Pênaltis';
    case 'ratings':
      return 'Notas';
    case 'stats':
      return 'Dados';
    case 'recap':
      return 'Resumo';
  }
}

function sanitizeLineup(
  draft: TacticsDraft,
  players: Player[],
  competition?: string | null,
  gameDate?: string | null,
): TacticsDraft {
  const ok = (id: string) => {
    const p = players.find(x => x.id === id);
    return !!p && !isPlayerBlockedFromLineup(p, competition, gameDate);
  };
  return {
    ...draft,
    formation: draft.formation.filter(f => ok(f.playerId)),
    bench: draft.bench.filter(ok),
  };
}

export default function MatchPlay() {
  const { matchId } = useParams<{ matchId: string }>();
  const navigate = useNavigate();
  const { state, getMatch, completeMatch, updateCompletedMatch, addSocialPost, setFanDemand } = useGame();

  const match = matchId ? getMatch(matchId) : undefined;
  const isEdit = match?.status === 'completed';
  const players = useMemo(() => sortByPosition(state.players), [state.players]);
  const teamName = state.team?.name ?? '';

  const [step, setStep] = useState<Step>('lineup');

  const matchCompetition = match?.competition ?? null;

  // A escalação da partida parte do que já foi registrado nela, ou da tática salva
  // (atletas lesionados/suspensos nesta competição são removidos automaticamente)
  const gameDate = state.currentDate;
  const [lineup, setLineup] = useState<TacticsDraft>(() =>
    sanitizeLineup(
      resolveTactics(match?.lineup ?? state.tactics, players),
      players,
      match?.competition,
      state.currentDate,
    ),
  );
  const { formationKey, style, formation, bench } = lineup;
  const clubKits = resolveKits(
    state.team,
    state.team?.primaryColor ?? DEFAULT_PRIMARY,
    state.team?.secondaryColor ?? DEFAULT_SECONDARY,
  );
  // Uniforme da partida: o escolhido; sem escolha, o 1º em casa e o 2º fora
  const [chosenKitId, setChosenKitId] = useState<string | null>(() => match?.lineup?.kitId ?? null);
  const activeKit =
    clubKits.find(k => k.id === chosenKitId) ?? kitForLocation(clubKits, match?.location ?? 'home');
  const preset = getFormationPreset(formationKey);
  const availabilityWarnings = lineupWarnings(
    formation,
    formationKey,
    players,
    bench,
    matchCompetition,
    gameDate,
  ).filter(w => w.kind === 'availability');

  const [goalsFor, setGoalsFor] = useState(match?.goalsFor ?? 0);
  const [goalsAgainst, setGoalsAgainst] = useState(match?.goalsAgainst ?? 0);

  const [teamGoals, setTeamGoals] = useState<TeamGoalEntry[]>(() => {
    if (!match?.goals.length) return [];
    return match.goals.map(g => ({
      id: uid(),
      type: g.isOwnGoal ? ('own' as const) : ('team' as const),
      playerId: g.isOwnGoal ? undefined : g.playerId,
      opponentScorerName: g.opponentScorerName,
      assistPlayerId: g.assistPlayerId,
      minute: { base: g.minute, stoppage: g.stoppage },
      isPenalty: g.isPenalty,
    }));
  });

  const [teamCards, setTeamCards] = useState<TeamCardEntry[]>(() =>
    (match?.cards ?? []).map(c => ({
      id: uid(),
      playerId: c.playerId,
      playerName: c.playerName,
      type: c.type,
      minute: { base: c.minute, stoppage: c.stoppage },
    })),
  );

  const [teamSubs, setTeamSubs] = useState<SubstitutionEvent[]>(
    () => (match?.substitutions ?? []).filter(s => s.side === 'team'),
  );
  const [injuries, setInjuries] = useState<TeamInjuryEntry[]>(() => match?.injuries ?? []);
  const [opponentGoals, setOpponentGoals] = useState<OpponentGoalEntry[]>(
    () => match?.opponentGoals ?? [],
  );
  const [opponentCards, setOpponentCards] = useState<OpponentCardEntry[]>(
    () => match?.opponentCards ?? [],
  );
  const [opponentSubs, setOpponentSubs] = useState<OpponentSubEntry[]>(
    () => match?.opponentSubs ?? [],
  );
  const [matchStats, setMatchStats] = useState<MatchStats>(
    () => match?.stats ?? { team: {}, opponent: {} },
  );
  const [liveMode, setLiveMode] = useState(false);
  const [shootout, setShootout] = useState(() => match?.shootout ?? emptyShootout());

  const [ratings, setRatings] = useState<Record<string, number | null>>(() => {
    const map: Record<string, number | null> = {};
    for (const r of match?.playerRatings ?? []) map[r.playerId] = r.rating;
    return map;
  });
  const [motmPlayerId, setMotmPlayerId] = useState<string | null>(match?.motmPlayerId ?? null);
  const [worstPlayerId, setWorstPlayerId] = useState<string | null>(match?.worstPlayerId ?? null);
  const [description, setDescription] = useState(match?.description ?? '');

  const homeAway = match ? getHomeAway(teamName, { ...match, goalsFor, goalsAgainst }) : null;
  const starters = formation.map(f => f.playerId);
  const lineupValid =
    isLineupComplete(formation, formationKey, players, matchCompetition, gameDate) &&
    bench.length <= 9 &&
    !bench.some(id => {
      const p = players.find(x => x.id === id);
      return !!p && isPlayerBlockedFromLineup(p, matchCompetition, gameDate);
    });

  const homeGoals = homeAway?.homeTeam === teamName ? goalsFor : goalsAgainst;
  const awayGoals = homeAway?.awayTeam === teamName ? goalsFor : goalsAgainst;
  const ourPitchSide: 'home' | 'away' =
    match?.location === 'away' ? 'away' : 'home';

  // Mata-mata empatado (ou agregado empatado na volta) vai para os pênaltis
  const hasShootout =
    !!match &&
    (needsShootout(match, goalsFor, goalsAgainst, findCompetition(state.seasonCompetitions, match.competition), state.matches) ||
      (!!match.shootout && goalsFor === match.goalsFor && goalsAgainst === match.goalsAgainst));
  const shootoutStarted = [...shootout.us, ...shootout.them].some(k => k.scored != null);

  useEffect(() => {
    setTeamGoals(prev => syncTeamGoalsCount(prev, goalsFor, uid));
  }, [goalsFor]);

  useEffect(() => {
    setOpponentGoals(prev => {
      if (prev.length === goalsAgainst) return prev;
      if (prev.length < goalsAgainst) {
        return [
          ...prev,
          ...Array.from({ length: goalsAgainst - prev.length }, () => ({
            id: uid(),
            scorerName: '',
            minute: defaultMinute(),
          })),
        ];
      }
      return prev.slice(0, goalsAgainst);
    });
  }, [goalsAgainst]);

  const [reaction, setReaction] = useState<{ sig: string; loading: boolean; data?: LineupReaction } | null>(null);
  const postedReaction = useRef(new Set<string>());

  // A torcida escolhe o nome uma vez, olhando o time previsto ao abrir a escalação
  const fanDemand = match && state.livelife.fanDemand?.matchId === match.id ? state.livelife.fanDemand : undefined;
  // Espera os 11 para saber quem ficou de fora
  const needsFanDemand = !!match && !isEdit && !!state.team && !fanDemand && starters.length >= 11;
  useEffect(() => {
    if (needsFanDemand) setFanDemand(pickFanDemand(match!, players, starters, state.matches, gameDate));
  });
  const fanCall = fanDemand?.playerId && !isEdit ? fanDemand : undefined;
  const fanCallMet = !!fanCall && starters.includes(fanCall.playerId!);

  if (!match || !homeAway) {
    return (
      <div className={styles.notFound}>
        <p>Partida não encontrada.</p>
        <button onClick={() => navigate('/dashboard')}>Voltar</button>
      </div>
    );
  }

  function setFormation(next: FormationSlot[]) {
    setLineup(current => ({ ...current, formation: next }));
  }

  function setBench(next: string[]) {
    setLineup(current => ({ ...current, bench: next }));
  }

  function handleFormationChange(key: FormationKey) {
    setLineup(current => {
      if (current.formationKey === key) return current;
      return {
        ...current,
        formationKey: key,
        formation: remapFormation(current.formation, current.formationKey, key, players),
      };
    });
  }

  function setHomeScore(v: number) {
    if (homeAway!.homeTeam === teamName) setGoalsFor(v);
    else setGoalsAgainst(v);
  }

  function setAwayScore(v: number) {
    if (homeAway!.awayTeam === teamName) setGoalsFor(v);
    else setGoalsAgainst(v);
  }

  function goAfterScore() {
    if (goalsFor > 0) setStep('teamGoals');
    else if (goalsAgainst > 0) setStep('pathChoice');
    else setStep('events');
  }

  function goAfterTeamGoals() {
    if (goalsAgainst > 0) setStep('pathChoice');
    else setStep('events');
  }

  function buildInput(matchId: string) {
    const starterIds = formation.map(f => f.playerId);
    const enteredIds = teamSubs.map(s => s.playerInId).filter(Boolean);
    const playerMatches = [...new Set([...starterIds, ...enteredIds])];

    return {
      matchId,
      goalsFor,
      goalsAgainst,
      goals: buildGoalEvents(teamGoals, players),
      assists: buildAssistEvents(teamGoals, players),
      cards: buildCardEvents(teamCards),
      playerMatches,
      lineup: { formation, bench, formationKey, style, kitId: activeKit.id },
      substitutions: teamSubs,
      injuries: injuries.filter(i => !!i.playerId && !!i.returnDate),
      opponentGoalScorers: opponentGoalsText(opponentGoals) || undefined,
      opponentGoals: opponentGoals.length ? opponentGoals : undefined,
      opponentCards: opponentCards.length ? opponentCards : undefined,
      opponentSubs: opponentSubs.length ? opponentSubs : undefined,
      description: description.trim() || undefined,
      playerRatings: buildRatingsArray(ratings),
      motmPlayerId: motmPlayerId ?? undefined,
      worstPlayerId: worstPlayerId ?? undefined,
      stats: cleanMatchStats(matchStats),
      shootout: hasShootout && shootoutWinner(shootout) ? shootout : undefined,
    };
  }

  function handleFinish() {
    if (!match) return;
    const input = buildInput(match.id);
    if (isEdit) {
      updateCompletedMatch(input);
      navigate('/dashboard');
    } else {
      completeMatch(input);
      navigate(`/match/${match.id}/competition`);
    }
  }

  // Repercussão da escalação (manchete + comentários) ao confirmar o time
  const lineupSig = `${formationKey}:${formation.map(f => f.playerId).sort().join(',')}`;
  const reactionNow = reaction && reaction.sig === lineupSig ? reaction : null;

  function startReaction() {
    if (!match || !state.team) return;
    const sig = lineupSig;
    const input: LineupInput = {
      teamName: state.team.name,
      opponent: match.opponent,
      competition: match.competition,
      formationKey,
      starters: formation.flatMap(f => players.find(p => p.id === f.playerId) ?? []),
      bench: bench.flatMap(id => players.find(p => p.id === id) ?? []),
      squad: players,
      memory: careerMemory(state.team),
      fanCall: fanCall ? { playerId: fanCall.playerId!, name: fanCall.name! } : undefined,
    };
    setReaction({ sig, loading: true });
    const ai = loadAiSettings();
    const run = isAiOn(ai)
      ? aiReaction(ai, input, `lineup:${match.id}:${sig}`).catch(() => templateReaction(input))
      : Promise.resolve(templateReaction(input));
    void run.then(data => {
      setReaction(cur => (cur && cur.sig === sig ? { sig, loading: false, data } : cur));
      if (postedReaction.current.has(match.id)) return;
      postedReaction.current.add(match.id);
      addSocialPost(
        newSocialPost({
          date: (state.currentDate ?? match.date).slice(0, 10),
          type: 'headline',
          content: data.title,
          body: data.body,
          headlineStyle: 'journalistic',
          author: 'Gazeta ClubOS',
          matchId: match.id,
          comments: data.comments,
        }),
      );
    });
  }

  function canContinue(): boolean {
    if (step === 'lineup') return lineupValid;
    if (step === 'score' && liveMode) {
      return (
        isResultStepValid(goalsFor, teamGoals, injuries) &&
        isOpponentGoalsValid(goalsAgainst, opponentGoals)
      );
    }
    if (step === 'teamGoals') return isTeamGoalsValid(goalsFor, teamGoals);
    if (step === 'opponentGoals') return isOpponentGoalsValid(goalsAgainst, opponentGoals);
    if (step === 'events') return areInjuriesValid(injuries);
    // Ou a disputa está decidida, ou nada foi marcado (não houve pênaltis)
    if (step === 'shootout') return !shootoutStarted || !!shootoutWinner(shootout);
    if (step === 'ratings' || step === 'stats' || step === 'recap') return areInjuriesValid(injuries);
    return true;
  }

  function handleNext() {
    if (step === 'lineup') {
      if (!isEdit && !reactionNow) startReaction();
      else setStep('score');
    } else if (step === 'score') {
      if (liveMode) setStep(hasShootout ? 'shootout' : 'ratings');
      else goAfterScore();
    }
    else if (step === 'teamGoals') goAfterTeamGoals();
    else if (step === 'opponentGoals') setStep('events');
    else if (step === 'events') setStep(hasShootout ? 'shootout' : 'ratings');
    else if (step === 'shootout') setStep('ratings');
    else if (step === 'ratings') setStep('stats');
    else if (step === 'stats') setStep('recap');
    else if (step === 'recap') handleFinish();
  }

  function handleBack() {
    if (step === 'lineup') navigate('/dashboard');
    else if (step === 'score') setStep('lineup');
    else if (step === 'teamGoals') setStep('score');
    else if (step === 'pathChoice') setStep(goalsFor > 0 ? 'teamGoals' : 'score');
    else if (step === 'opponentGoals') setStep('pathChoice');
    else if (step === 'events') {
      if (goalsAgainst > 0) setStep('pathChoice');
      else if (goalsFor > 0) setStep('teamGoals');
      else setStep('score');
    } else if (step === 'shootout') setStep(liveMode ? 'score' : 'events');
    else if (step === 'ratings') setStep(hasShootout ? 'shootout' : liveMode ? 'score' : 'events');
    else if (step === 'stats') setStep('ratings');
    else if (step === 'recap') setStep('stats');
  }

  function autoNumbers() {
    return autoMatchNumbers({
      goalsFor,
      goalsAgainst,
      goals: buildGoalEvents(teamGoals, players),
      assists: buildAssistEvents(teamGoals, players),
      cards: buildCardEvents(teamCards),
      opponentGoals,
      opponentCards,
      opponentSubs,
      substitutions: teamSubs,
    });
  }

  const visibleDots = STEP_ORDER.filter(s => {
    if (s === 'shootout' && !hasShootout) return false;
    if (s === 'teamGoals' && goalsFor === 0 && step !== 'teamGoals') return false;
    if (s === 'pathChoice' && goalsAgainst === 0 && step !== 'pathChoice') return false;
    if (s === 'opponentGoals' && goalsAgainst === 0 && step !== 'opponentGoals') return false;
    return true;
  });

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{isEdit ? 'Editar partida' : 'Registrar partida'}</h1>
          <p className={styles.sub}>
            {match.competition} · {new Date(`${match.date.slice(0, 10)}T12:00:00`).toLocaleDateString('pt-BR')}
            {' · '}
            {liveMode && step === 'score' ? 'Ao vivo' : stepLabel(step)}
          </p>
        </div>
        <div className={styles.headerRight}>
          {step === 'score' && (
            <button
              type="button"
              className={`${styles.liveSwitch} ${liveMode ? styles.liveSwitchOn : ''}`}
              onClick={() => setLiveMode(v => !v)}
              aria-pressed={liveMode}
              title={liveMode ? 'Desativar modo ao vivo' : 'Ativar modo ao vivo'}
            >
              <span className={styles.liveKnob} />
              <span className={styles.liveLabel}>Ao Vivo</span>
            </button>
          )}
          {!liveMode && (
            <div className={styles.steps} aria-hidden>
              {visibleDots.map(s => (
                <span
                  key={s}
                  className={`${styles.stepDot} ${step === s ? styles.stepActive : ''}`}
                  title={stepLabel(s)}
                />
              ))}
            </div>
          )}
        </div>
      </header>

      {step === 'lineup' && (
        <section className={styles.section}>
          <div className={styles.lineupHead}>
            <h2 className={styles.sectionTitle}>Escalação titular</h2>
            {state.tacticsPresets.length > 0 && (
              <label className={styles.tacticsSelectWrap}>
                <span className={styles.tacticsSelectLabel}>Tática</span>
                <select
                  className={styles.tacticsSelect}
                  value=""
                  onChange={e => {
                    const id = e.target.value;
                    if (!id) return;
                    const preset = state.tacticsPresets.find(p => p.id === id);
                    if (preset) {
                      setLineup(
                        sanitizeLineup(
                          resolveTactics(preset, players),
                          players,
                          matchCompetition,
                          gameDate,
                        ),
                      );
                    }
                  }}
                >
                  <option value="">Usar tática…</option>
                  {state.tacticsPresets.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {fanCall && (
            <div className={`${styles.fanCall} ${fanCallMet ? styles.fanCallMet : ''}`} role="status">
              <strong>A torcida pede {fanCall.name}</strong>
              <span>
                {fanCall.reason}. {fanCallMet ? 'Está no time titular.' : 'Está fora do time titular.'}
              </span>
              <small>
                Confiança da torcida: atendido e vitória +2 · ignorado e vitória +1 · ignorado e derrota −3.
              </small>
            </div>
          )}
          <FormationPicker
            value={formationKey}
            onChange={handleFormationChange}
            showDescription={false}
          />
          <KitChooser
            kits={clubKits}
            value={activeKit.id}
            onChange={setChosenKitId}
            label="Uniforme da partida"
          />
          <div className={styles.lineupCard}>
            <FormationField
              players={players}
              formation={formation}
              onFormationChange={setFormation}
              bench={bench}
              onBenchChange={setBench}
              showBench
              benchMin={0}
              benchMax={9}
              slotMode
              preset={preset}
              kitColor={activeKit.base}
              kit={activeKit}
              primaryColor={state.team?.primaryColor ?? DEFAULT_PRIMARY}
              secondaryColor={state.team?.secondaryColor ?? DEFAULT_SECONDARY}
              competition={matchCompetition}
            />
          </div>
          {availabilityWarnings.length > 0 && (
            <ul className={styles.lineupWarnList}>
              {availabilityWarnings.map((w, i) => (
                <li key={i}>{w.message}</li>
              ))}
            </ul>
          )}
          {reactionNow && <LineupReactionPanel loading={reactionNow.loading} reaction={reactionNow.data} />}
        </section>
      )}

      {step === 'score' && (
        <section className={styles.section}>
          {!liveMode && <h2 className={styles.sectionTitle}>Placar</h2>}
          {liveMode ? (
            <MatchResultStep
              teamName={teamName}
              opponentName={match.opponent}
              homeTeam={homeAway.homeTeam}
              awayTeam={homeAway.awayTeam}
              isTeamHome={ourPitchSide === 'home'}
              goalsFor={goalsFor}
              goalsAgainst={goalsAgainst}
              onGoalsForChange={setGoalsFor}
              onGoalsAgainstChange={setGoalsAgainst}
              starters={starters}
              bench={bench}
              players={players}
              teamGoals={teamGoals}
              onTeamGoalsChange={setTeamGoals}
              teamCards={teamCards}
              onTeamCardsChange={setTeamCards}
              teamSubs={teamSubs}
              onTeamSubsChange={setTeamSubs}
              injuries={injuries}
              onInjuriesChange={setInjuries}
              opponentGoals={opponentGoals}
              onOpponentGoalsChange={setOpponentGoals}
              opponentCards={opponentCards}
              onOpponentCardsChange={setOpponentCards}
              opponentSubs={opponentSubs}
              onOpponentSubsChange={setOpponentSubs}
            />
          ) : (
            <ScoreStep
              homeTeam={homeAway.homeTeam}
              awayTeam={homeAway.awayTeam}
              homeGoals={homeGoals}
              awayGoals={awayGoals}
              onHomeGoalsChange={setHomeScore}
              onAwayGoalsChange={setAwayScore}
            />
          )}
        </section>
      )}

      {step === 'teamGoals' && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Gols — {teamName}</h2>
          <TeamGoalsStep
            teamName={teamName}
            players={players}
            starters={starters}
            bench={bench}
            teamGoals={teamGoals}
            onTeamGoalsChange={setTeamGoals}
            teamSubs={teamSubs}
            onTeamSubsChange={setTeamSubs}
            injuries={injuries}
          />
        </section>
      )}

      {step === 'pathChoice' && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Continuar</h2>
          <PathChoiceStep
            opponentName={match.opponent}
            onOpponent={() => setStep('opponentGoals')}
            onEvents={() => setStep('events')}
          />
        </section>
      )}

      {step === 'opponentGoals' && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Gols — {match.opponent}</h2>
          <OpponentGoalsStep
            opponentName={match.opponent}
            goals={opponentGoals}
            onChange={setOpponentGoals}
          />
        </section>
      )}

      {step === 'events' && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Incidências</h2>
          <EventsStep
            players={players}
            starters={starters}
            bench={bench}
            teamSubs={teamSubs}
            onTeamSubsChange={setTeamSubs}
            teamCards={teamCards}
            onTeamCardsChange={setTeamCards}
            injuries={injuries}
            onInjuriesChange={setInjuries}
          />
        </section>
      )}

      {step === 'shootout' && (
        <section className={styles.section}>
          <ShootoutStep
            teamName={teamName}
            opponentName={match.opponent}
            location={match.location}
            takers={players.filter(p => [...starters, ...teamSubs.map(s => s.playerInId)].includes(p.id))}
            shootout={shootout}
            onChange={setShootout}
          />
        </section>
      )}

      {step === 'ratings' && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Notas</h2>
          <MatchSummaryStep
            players={players}
            starters={starters}
            bench={bench}
            teamSubs={teamSubs}
            teamCards={teamCards}
            ratings={ratings}
            onRatingsChange={setRatings}
            motmPlayerId={motmPlayerId}
            worstPlayerId={worstPlayerId}
            onMotmChange={setMotmPlayerId}
            onWorstChange={setWorstPlayerId}
            description={description}
            onDescriptionChange={setDescription}
          />
        </section>
      )}

      {step === 'stats' && (
        <section className={styles.section}>
          <MatchStatsStep
            teamName={teamName}
            opponentName={match.opponent}
            location={match.location}
            stats={matchStats}
            onChange={setMatchStats}
            auto={autoNumbers()}
          />
        </section>
      )}

      {step === 'recap' && (
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Resumo da partida</h2>
          <MatchRecapStep
            teamName={teamName}
            opponentName={match.opponent}
            homeTeam={homeAway.homeTeam}
            awayTeam={homeAway.awayTeam}
            homeGoals={homeGoals}
            awayGoals={awayGoals}
            competition={match.competition}
            ourPitchSide={ourPitchSide}
            players={players}
            teamGoals={teamGoals}
            opponentGoals={opponentGoals}
            teamCards={teamCards}
            teamSubs={teamSubs}
            injuries={injuries}
            opponentCards={opponentCards}
            opponentSubs={opponentSubs}
          />
          {cleanMatchStats(matchStats) && (
            <MatchStatsComparison
              teamName={teamName}
              opponentName={match.opponent}
              location={match.location}
              stats={matchStats}
              auto={autoNumbers()}
            />
          )}
          <CopyMatchButton
            match={{ ...match, ...buildInput(match.id) }}
            teamName={teamName}
            className={styles.copyBtn}
          />
        </section>
      )}

      {step !== 'pathChoice' && (
        <div className={styles.actions}>
          <button type="button" className={styles.backBtn} onClick={handleBack}>
            {step === 'lineup' ? 'Cancelar' : 'Voltar'}
          </button>
          <button
            type="button"
            className={styles.nextBtn}
            disabled={!canContinue()}
            onClick={handleNext}
          >
            {step === 'recap' && isEdit
              ? 'Salvar e continuar'
              : step === 'shootout' && !shootoutStarted
                ? 'Não houve pênaltis'
                : step === 'stats' && !cleanMatchStats(matchStats)
                ? 'Pular etapa'
                : step === 'lineup' && reactionNow
                  ? 'Seguir para o jogo'
                  : 'Continuar'}
          </button>
        </div>
      )}
    </div>
  );
}
