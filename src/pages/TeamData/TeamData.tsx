import { useMemo, useState, type ReactNode } from 'react';
import { useGame } from '../../context/GameContext';
import ClubCrest from '../../components/ClubCrest/ClubCrest';
import MatchRecapModal from '../../components/MatchRecapModal/MatchRecapModal';
import { StatRow } from '../../components/MatchStats/StatBar';
import shared from '../../components/MatchStats/MatchStats.module.css';
import type { Match, MatchLocation } from '../../types/Match';
import { DEFAULT_PRIMARY, DEFAULT_SECONDARY } from '../../utils/clubColors';
import { ALL_STATS } from '../../utils/matchDetailStats';
import { locationLabel } from '../../utils/matchStats';
import {
  formerPlayersForScope,
  matchesForScope,
  playerStatsForScope,
  type HistoryScope,
} from '../../utils/historyScope';
import {
  GOAL_WINDOWS,
  biggestResult,
  byOpponent,
  favoriteVictim,
  goalsByWindow,
  longestStreak,
  nemesis,
  opponentScorers,
  playerTotals,
  possessionAverage,
  shootingRates,
  sideAverage,
  summarize,
  type OpponentSummary,
  type PlayerTotals,
  type RankEntry,
} from '../../utils/teamDashboard';
import { PairColumns, PercentLine } from './charts';
import styles from './TeamData.module.css';

const CHART_GAMES = 20;

type Outcome = 'win' | 'draw' | 'loss';

const RESULT: Record<Outcome, { letter: string; className: string; label: string }> = {
  win: { letter: 'V', className: styles.win, label: 'Nas vitórias' },
  draw: { letter: 'E', className: styles.draw, label: 'Nos empates' },
  loss: { letter: 'D', className: styles.loss, label: 'Nas derrotas' },
};

const num = (v: number | null, digits = 1) =>
  v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: digits });
const pct = (v: number | null) => (v == null ? '—' : `${Math.round(v)}%`);
const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const fullDate = (iso: string) => `${shortDate(iso)}/${iso.slice(0, 4)}`;
const outcome = (m: Match): Outcome =>
  m.goalsFor > m.goalsAgainst ? 'win' : m.goalsFor === m.goalsAgainst ? 'draw' : 'loss';
const matchTitle = (m: Match) => `${fullDate(m.date)} vs ${m.opponent} (${m.goalsFor}×${m.goalsAgainst})`;

function Tile({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className={styles.tile}>
      <span className={styles.tileLabel}>{label}</span>
      <strong className={styles.tileValue}>{value}</strong>
      {note && <span className={styles.tileNote}>{note}</span>}
    </div>
  );
}

function Panel({ title, note, wide, children }: { title: string; note?: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`${styles.panel} ${wide ? styles.wide : ''}`}>
      <header className={styles.panelHead}>
        <h2>{title}</h2>
        {note && <span>{note}</span>}
      </header>
      {children}
    </section>
  );
}

function Ranking({ entries, empty }: { entries: RankEntry[]; empty: string }) {
  const [all, setAll] = useState(false);
  if (!entries.length) return <p className={styles.empty}>{empty}</p>;
  const max = Math.max(...entries.map(e => e.value), 1);
  return (
    <>
      <ol className={styles.ranking}>
        {entries.slice(0, all ? 20 : 5).map((e, i) => (
          <li key={e.id}>
            <span className={styles.rankPos}>{i + 1}</span>
            <div className={styles.rankBody}>
              <div className={styles.rankTop}>
                <span>{e.name}{e.detail && <small>{e.detail}</small>}</span>
                <strong>{num(e.value, 2)}</strong>
              </div>
              <div className={styles.rankTrack}><div style={{ width: `${(e.value / max) * 100}%` }} /></div>
            </div>
          </li>
        ))}
      </ol>
      {entries.length > 5 && (
        <button type="button" className={styles.more} onClick={() => setAll(v => !v)}>
          {all ? 'Mostrar menos' : 'Ver mais'}
        </button>
      )}
    </>
  );
}

function Highlight({
  label,
  title,
  detail,
  tone,
  onClick,
}: {
  label: string;
  title: string;
  detail: string;
  tone: 'good' | 'bad';
  onClick?: () => void;
}) {
  const className = `${styles.highlight} ${tone === 'good' ? styles.good : styles.bad}`;
  const body = (
    <>
      <span className={styles.tileLabel}>{label}</span>
      <strong>{title}</strong>
      <span className={styles.tileNote}>{detail}</span>
    </>
  );
  return onClick ? (
    <button type="button" className={className} onClick={onClick}>{body}</button>
  ) : (
    <div className={className}>{body}</div>
  );
}

function RecordTable({ title, rows }: { title: string; rows: OpponentSummary[] }) {
  return (
    <Panel title={title}>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr><th /><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>Aprov.</th></tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td>{r.games}</td><td>{r.wins}</td><td>{r.draws}</td><td>{r.losses}</td>
                <td>{r.goalsFor}</td><td>{r.goalsAgainst}</td><td>{pct(r.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export default function TeamData() {
  const { state } = useGame();
  const [scope, setScope] = useState<HistoryScope>('current');
  const [competition, setCompetition] = useState('');
  const [location, setLocation] = useState<'' | MatchLocation>('');
  const [openMatch, setOpenMatch] = useState<Match | null>(null);
  const [showTable, setShowTable] = useState(false);

  const teamName = state.team?.name ?? 'Meu time';

  const seasons = useMemo(() => {
    const set = new Set<number>(state.seasonHistory.map(s => s.season));
    for (const m of state.matches) if (m.status === 'completed' && m.season != null) set.add(m.season);
    set.delete(state.season);
    return [...set].sort((a, b) => b - a);
  }, [state.seasonHistory, state.matches, state.season]);

  const scoped = useMemo(
    () => matchesForScope(state.matches, scope, state.season),
    [state.matches, scope, state.season],
  );
  const competitions = useMemo(() => [...new Set(scoped.map(m => m.competition))].sort(), [scoped]);
  const matches = useMemo(
    () =>
      scoped
        .filter(m => (!competition || m.competition === competition) && (!location || m.location === location))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [scoped, competition, location],
  );

  const everyone = useMemo(
    () => [...state.players, ...state.formerPlayers],
    [state.players, state.formerPlayers],
  );
  const totals = useMemo(
    () => playerTotals(matches, new Map(everyone.map(p => [p.id, p.name]))),
    [matches, everyone],
  );

  // Sem filtro, gols/assistências vêm das estatísticas dos atletas (incluem histórico importado)
  const filtered = !!competition || !!location;
  const contributions = useMemo(() => {
    if (filtered) return totals;
    const pool = [
      ...state.players,
      ...formerPlayersForScope(state.formerPlayers, scope, state.seasonHistory, state.season),
    ];
    return pool.map(p => {
      const s = playerStatsForScope(p, scope, state.seasonHistory, state.season);
      return { id: p.id, name: p.name, matches: s.matches, goals: s.goals, assists: s.assists };
    });
  }, [filtered, totals, state.players, state.formerPlayers, state.seasonHistory, state.season, scope]);

  const rank = (value: (p: (typeof contributions)[number]) => number): RankEntry[] =>
    contributions
      .map(p => ({ id: p.id, name: p.name, value: value(p), detail: `${p.matches} jogos` }))
      .filter(e => e.value > 0)
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));

  const rankTotals = (value: (t: PlayerTotals) => number, detail: (t: PlayerTotals) => string): RankEntry[] =>
    totals
      .map(t => ({ id: t.id, name: t.name, value: value(t), detail: detail(t) }))
      .filter(e => e.value > 0)
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));

  const summary = summarize(matches);
  const possession = possessionAverage(matches);
  const shots = sideAverage(matches, 'team', 'shots');
  const onTarget = sideAverage(matches, 'team', 'shotsOnTarget');
  const fouls = sideAverage(matches, 'team', 'fouls');
  const shooting = shootingRates(matches);
  const withStats = matches.filter(m => m.stats).length;
  const cleanSheets = matches.filter(m => m.goalsAgainst === 0).length;
  const yellow = matches.reduce((n, m) => n + m.cards.filter(c => c.type === 'yellow').length, 0);
  const red = matches.reduce((n, m) => n + m.cards.filter(c => c.type === 'red').length, 0);
  const perGame = (v: number) => (summary.games ? v / summary.games : null);

  const opponents = byOpponent(matches);
  const victim = favoriteVictim(opponents);
  const rival = nemesis(opponents);
  const bestWin = biggestResult(matches, 'win');
  const worstLoss = biggestResult(matches, 'loss');
  const against = opponentScorers(matches);
  const windows = goalsByWindow(matches);

  const recent = matches.slice(-CHART_GAMES);
  const shotGames = matches.filter(m => m.stats?.team.shots != null).slice(-CHART_GAMES);
  const possessionGames = matches.filter(m => m.stats?.possession != null).slice(-CHART_GAMES);
  const ratePoints = matches.map((m, i) => ({
    key: m.id,
    title: matchTitle(m),
    value: summarize(matches.slice(0, i + 1)).rate ?? 0,
  }));

  const places: OpponentSummary[] = (['home', 'away', 'neutral'] as const)
    .map(l => ({ name: locationLabel(l), ...summarize(matches.filter(m => m.location === l)) }))
    .filter(r => r.games);
  const leagues: OpponentSummary[] = [...new Set(matches.map(m => m.competition))]
    .map(c => ({ name: c, ...summarize(matches.filter(m => m.competition === c)) }))
    .sort((a, b) => b.games - a.games);

  const tabs: { value: HistoryScope; label: string }[] = [
    { value: 'current', label: `Atual (${state.season})` },
    { value: 'total', label: 'Todas as temporadas' },
    ...seasons.map(s => ({ value: s as HistoryScope, label: String(s) })),
  ];

  const scorerPanels = (
    <>
      <Panel title="Artilheiros">
        <Ranking entries={rank(p => p.goals)} empty="Nenhum gol registrado." />
      </Panel>
      <Panel title="Garçons" note="assistências">
        <Ranking entries={rank(p => p.assists)} empty="Nenhuma assistência registrada." />
      </Panel>
      <Panel title="Participações em gol" note="gols + assistências">
        <Ranking entries={rank(p => p.goals + p.assists)} empty="Sem participações ainda." />
      </Panel>
    </>
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <ClubCrest
          primary={state.team?.primaryColor ?? DEFAULT_PRIMARY}
          secondary={state.team?.secondaryColor ?? DEFAULT_SECONDARY}
          size={44}
        />
        <div>
          <h1>Dados do time</h1>
          <p>{teamName}</p>
        </div>
      </header>

      <div className={styles.tabs} role="tablist">
        {tabs.map(t => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={scope === t.value}
            className={scope === t.value ? styles.tabOn : ''}
            onClick={() => {
              setScope(t.value);
              setCompetition('');
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className={styles.filters}>
        <select value={competition} onChange={e => setCompetition(e.target.value)} aria-label="Competição">
          <option value="">Todas as competições</option>
          {competitions.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={location} onChange={e => setLocation(e.target.value as '' | MatchLocation)} aria-label="Mando de campo">
          <option value="">Qualquer mando</option>
          <option value="home">{locationLabel('home')}</option>
          <option value="away">{locationLabel('away')}</option>
          <option value="neutral">{locationLabel('neutral')}</option>
        </select>
      </div>

      {!matches.length ? (
        <>
          <p className={styles.emptyBig}>
            Nenhuma partida concluída neste recorte. Registre um jogo para o painel ganhar vida.
          </p>
          <div className={styles.grid}>{scorerPanels}</div>
        </>
      ) : (
        <>
          <section className={styles.hero}>
            <div className={styles.heroMain}>
              <span className={styles.tileLabel}>Aproveitamento</span>
              <strong>{pct(summary.rate)}</strong>
              <span className={styles.tileNote}>{summary.points} pontos em {summary.games} jogos</span>
            </div>
            <div className={styles.heroSide}>
              <div className={styles.split} aria-hidden>
                {summary.wins > 0 && <span className={styles.win} style={{ flexGrow: summary.wins }} />}
                {summary.draws > 0 && <span className={styles.draw} style={{ flexGrow: summary.draws }} />}
                {summary.losses > 0 && <span className={styles.loss} style={{ flexGrow: summary.losses }} />}
              </div>
              <div className={styles.splitLegend}>
                <span><i className={styles.win} />{summary.wins} vitórias</span>
                <span><i className={styles.draw} />{summary.draws} empates</span>
                <span><i className={styles.loss} />{summary.losses} derrotas</span>
              </div>
              <span className={styles.tileLabel}>Últimos jogos (o mais recente à direita)</span>
              <div className={styles.form}>
                {matches.slice(-10).map(m => (
                  <button
                    key={m.id}
                    type="button"
                    className={RESULT[outcome(m)].className}
                    onClick={() => setOpenMatch(m)}
                    title={matchTitle(m)}
                    aria-label={matchTitle(m)}
                  >
                    {RESULT[outcome(m)].letter}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <div className={styles.tiles}>
            <Tile label="Gols marcados" value={summary.goalsFor} note={`${num(perGame(summary.goalsFor), 2)} por jogo`} />
            <Tile label="Gols sofridos" value={summary.goalsAgainst} note={`${num(perGame(summary.goalsAgainst), 2)} por jogo`} />
            <Tile label="Saldo de gols" value={`${summary.goalsFor > summary.goalsAgainst ? '+' : ''}${summary.goalsFor - summary.goalsAgainst}`} />
            <Tile label="Jogos sem sofrer gol" value={cleanSheets} note={`${pct(perGame(cleanSheets * 100))} dos jogos`} />
            <Tile label="Posse média" value={possession.avg == null ? '—' : `${num(possession.avg)}%`} note={`${possession.games} jogos com o dado`} />
            <Tile label="Finalizações" value={shots.games ? shots.total : '—'} note={`${num(shots.avg)} por jogo`} />
            <Tile label="Finalizações no gol" value={onTarget.games ? onTarget.total : '—'} note={`${num(onTarget.avg)} por jogo`} />
            <Tile label="Pontaria" value={pct(shooting.accuracy)} note="das finalizações vão no gol" />
            <Tile label="Conversão" value={pct(shooting.conversion)} note="das finalizações viram gol" />
            <Tile label="Faltas" value={fouls.games ? fouls.total : '—'} note={`${num(fouls.avg)} por jogo`} />
            <Tile label="Cartões" value={`${yellow} / ${red}`} note="amarelos / vermelhos" />
            <Tile label="Maior invencibilidade" value={longestStreak(matches, m => outcome(m) !== 'loss')} note="jogos seguidos" />
            <Tile label="Maior série de vitórias" value={longestStreak(matches, m => outcome(m) === 'win')} note="jogos seguidos" />
          </div>

          <h2 className={styles.sectionTitle}>Marcas e rivais</h2>
          <div className={styles.highlights}>
            <Highlight
              tone="good"
              label="Maior vitória"
              title={bestWin ? `${bestWin.goalsFor} × ${bestWin.goalsAgainst}` : '—'}
              detail={bestWin ? `${bestWin.opponent} · ${fullDate(bestWin.date)}` : 'Ainda sem vitórias'}
              onClick={bestWin ? () => setOpenMatch(bestWin) : undefined}
            />
            <Highlight
              tone="bad"
              label="Maior derrota"
              title={worstLoss ? `${worstLoss.goalsFor} × ${worstLoss.goalsAgainst}` : '—'}
              detail={worstLoss ? `${worstLoss.opponent} · ${fullDate(worstLoss.date)}` : 'Nenhuma derrota'}
              onClick={worstLoss ? () => setOpenMatch(worstLoss) : undefined}
            />
            <Highlight
              tone="good"
              label="Maior vítima"
              title={victim?.name ?? '—'}
              detail={victim ? `${victim.wins} vitória(s) em ${victim.games} jogo(s) · gols ${victim.goalsFor}–${victim.goalsAgainst}` : 'Ainda sem vitórias'}
            />
            <Highlight
              tone="bad"
              label="Maior carrasco"
              title={rival?.name ?? '—'}
              detail={rival ? `${rival.losses} derrota(s) em ${rival.games} jogo(s) · gols ${rival.goalsFor}–${rival.goalsAgainst}` : 'Ninguém nos venceu'}
            />
            <Highlight
              tone="bad"
              label="Algoz"
              title={against[0]?.name ?? '—'}
              detail={against[0] ? `${against[0].value} gol(s) contra nós · ${against[0].detail}` : 'Informe os autores dos gols adversários'}
            />
          </div>

          <div className={styles.grid}>
            <Panel title="Gols por partida" note={`últimos ${recent.length} jogos`} wide>
              <PairColumns
                aName="Marcados"
                bName="Sofridos"
                data={recent.map(m => ({ key: m.id, label: shortDate(m.date), title: matchTitle(m), a: m.goalsFor, b: m.goalsAgainst }))}
              />
            </Panel>

            <Panel title="Aproveitamento acumulado" note="jogo a jogo">
              <PercentLine points={ratePoints} />
            </Panel>

            <Panel title="Posse de bola" note={possessionGames.length ? `últimos ${possessionGames.length} com o dado` : undefined}>
              {possessionGames.length ? (
                <>
                  <PercentLine points={possessionGames.map(m => ({ key: m.id, title: matchTitle(m), value: m.stats!.possession! }))} />
                  <div className={styles.miniTiles}>
                    {(['win', 'draw', 'loss'] as const).map(k => {
                      const avg = possessionAverage(matches.filter(m => outcome(m) === k)).avg;
                      return <Tile key={k} label={RESULT[k].label} value={avg == null ? '—' : `${num(avg)}%`} />;
                    })}
                  </div>
                </>
              ) : (
                <p className={styles.empty}>Informe a posse na etapa “Dados” do registro (ou editando um jogo).</p>
              )}
            </Panel>

            <Panel title="Finalizações por partida" note={shotGames.length ? `últimos ${shotGames.length} com o dado` : undefined} wide>
              {shotGames.length ? (
                <PairColumns
                  aName="Total"
                  bName="No gol"
                  data={shotGames.map(m => ({ key: m.id, label: shortDate(m.date), title: matchTitle(m), a: m.stats!.team.shots!, b: m.stats!.team.shotsOnTarget ?? 0 }))}
                />
              ) : (
                <p className={styles.empty}>Sem finalizações informadas neste recorte.</p>
              )}
            </Panel>

            <Panel title="Médias: nós × adversários" note={`${withStats} de ${summary.games} jogos com dados`}>
              {withStats ? (
                <div className={`${shared.card} ${styles.bare}`}>
                  <div className={shared.sides}>
                    <span className={shared.sideName}><i className={shared.dotUs} />{teamName}</span>
                    <span className={shared.sideName}>Adversários<i className={shared.dotThem} /></span>
                  </div>
                  {possession.avg != null && (
                    <StatRow label="Posse" us={Math.round(possession.avg)} them={100 - Math.round(possession.avg)} suffix="%" max={100} />
                  )}
                  {ALL_STATS.map(def => {
                    const round = (v: number | null) => (v == null ? undefined : Math.round(v * 10) / 10);
                    const us = round(sideAverage(matches, 'team', def.key).avg);
                    const them = round(sideAverage(matches, 'opponent', def.key).avg);
                    if (us == null && them == null) return null;
                    return <StatRow key={def.key} label={def.label} us={us} them={them} suffix={def.suffix} max={def.suffix ? 100 : undefined} />;
                  })}
                </div>
              ) : (
                <p className={styles.empty}>Preencha os dados de partida para comparar.</p>
              )}
            </Panel>

            <Panel title="Quando saem os gols" note="por faixa de minuto">
              <PairColumns
                aName="Marcados"
                bName="Sofridos"
                data={GOAL_WINDOWS.map((w, i) => ({ key: w, label: w, title: `Minutos ${w}`, a: windows.scored[i], b: windows.conceded[i] }))}
              />
            </Panel>
          </div>

          <h2 className={styles.sectionTitle}>Destaques individuais</h2>
          <div className={styles.grid}>
            {scorerPanels}
            <Panel title="Melhores notas" note="média">
              <Ranking
                entries={rankTotals(t => (t.ratingCount ? Math.round((t.ratingSum / t.ratingCount) * 100) / 100 : 0), t => `${t.ratingCount} nota(s)`)}
                empty="Nenhuma nota registrada."
              />
            </Panel>
            <Panel title="Craque do jogo" note="vezes eleito">
              <Ranking entries={rankTotals(t => t.motm, t => `${t.matches} jogos`)} empty="Ninguém eleito ainda." />
            </Panel>
            <Panel title="Mais indisciplinados" note="cartões">
              <Ranking entries={rankTotals(t => t.yellow + t.red, t => `${t.yellow} amar. · ${t.red} verm.`)} empty="Nenhum cartão." />
            </Panel>
            <Panel title="Quem mais marcou contra nós">
              <Ranking entries={against} empty="Sem autores de gols adversários registrados." />
            </Panel>
          </div>

          <h2 className={styles.sectionTitle}>Recortes</h2>
          <div className={styles.grid}>
            <RecordTable title="Por mando de campo" rows={places} />
            <RecordTable title="Por competição" rows={leagues} />
            <RecordTable
              title="Adversários mais enfrentados"
              rows={[...opponents].sort((a, b) => b.games - a.games || b.wins - a.wins).slice(0, 8)}
            />
          </div>

          <button type="button" className={styles.more} onClick={() => setShowTable(v => !v)} aria-expanded={showTable}>
            {showTable ? 'Ocultar tabela de partidas' : 'Ver todas as partidas em tabela'}
          </button>
          {showTable && (
            <Panel title="Partidas">
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr><th>Jogo</th><th>Placar</th><th>Posse</th><th>Finaliz.</th><th>No gol</th><th>Faltas</th></tr>
                  </thead>
                  <tbody>
                    {[...matches].reverse().map(m => (
                      <tr key={m.id}>
                        <th scope="row">
                          <button type="button" className={styles.link} onClick={() => setOpenMatch(m)}>
                            {fullDate(m.date)} · {m.opponent}
                          </button>
                        </th>
                        <td>{m.goalsFor}×{m.goalsAgainst}</td>
                        <td>{m.stats?.possession != null ? `${m.stats.possession}%` : '—'}</td>
                        <td>{m.stats?.team.shots ?? '—'}</td>
                        <td>{m.stats?.team.shotsOnTarget ?? '—'}</td>
                        <td>{m.stats?.team.fouls ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}

      <MatchRecapModal
        open={!!openMatch}
        match={openMatch}
        players={everyone}
        teamName={teamName}
        onClose={() => setOpenMatch(null)}
      />
    </div>
  );
}
