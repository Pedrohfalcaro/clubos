/** Depois da partida: atualizar tabela ou chaveamento antes da coletiva. */
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import KnockoutBoard from '../../components/CompetitionBoard/KnockoutBoard';
import LeagueBoard from '../../components/CompetitionBoard/LeagueBoard';
import { useGame } from '../../context/GameContext';
import type { SocialPost } from '../../types/Social';
import { createInitialKnockoutPhase, hasKnockoutStage, hasLeagueStage } from '../../utils/competitionEngine';
import { findCompetition } from '../../utils/competitions';
import { isKnockoutNow } from '../../utils/ties';
import styles from './CompetitionUpdate.module.css';

export default function CompetitionUpdate() {
  const { matchId } = useParams<{ matchId: string }>();
  const { state, updateCompetition, getMatch } = useGame();
  const navigate = useNavigate();
  const [news, setNews] = useState<SocialPost | null>(null);

  const match = matchId ? getMatch(matchId) : undefined;
  const comp = match ? findCompetition(state.seasonCompetitions, match.competition) : undefined;
  const press = `/press-conference?ctx=post&matchId=${matchId}`;

  const knockout = !!comp && (isKnockoutNow(comp) || (!!match?.tie && hasKnockoutStage(comp.format)));
  const league = !!comp && !knockout && hasLeagueStage(comp.format);

  if (!match || !comp || comp.type === 'friendly' || (!knockout && !league)) {
    return <Navigate to={press} replace />;
  }
  // Quem escolheu não usar a tabela segue direto, sem a tela aparecer
  if (league && comp.tableMode === 'off' && comp.format === 'league') {
    return <Navigate to={press} replace />;
  }

  return (
    <div className={styles.page} style={{ ['--comp-color' as string]: comp.color }}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{knockout ? 'Mata-mata' : 'Classificação'}</p>
          <h1 className={styles.title}>{comp.name}</h1>
        </div>
        <button type="button" className={styles.continue} onClick={() => navigate(press)}>
          {news ? 'Ir para a coletiva' : 'Pular para a coletiva'}
        </button>
      </header>

      {news && (
        <article className={styles.news} role="status">
          <span>{news.author}</span>
          <h2>{news.content}</h2>
          <p>{news.body}</p>
        </article>
      )}

      {knockout ? (
        <KnockoutBoard comp={comp} matchId={match.id} opponent={match.opponent} onNews={setNews} />
      ) : (
        <>
          <LeagueBoard
            comp={comp}
            matchId={match.id}
            offLabel="Não quero fazer"
            saveLabel="Salvar tabela"
            onSaved={headline => {
              if (headline) setNews(headline);
              else navigate(press);
            }}
            onOff={() => navigate(press)}
          />
          {comp.format === 'league_knockout' && (
            <button
              type="button"
              className={styles.continue}
              onClick={() =>
                updateCompetition(comp.id, {
                  knockoutStarted: true,
                  knockoutPhases: comp.knockoutPhases?.length ? comp.knockoutPhases : [createInitialKnockoutPhase()],
                })
              }
            >
              A fase de grupos acabou: abrir mata-mata
            </button>
          )}
        </>
      )}
    </div>
  );
}
