import { useState, useEffect, useMemo, type CSSProperties } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useGame } from '../../context/GameContext';
import { useAuth } from '../../context/AuthContext';
import Tutorial from '../Tutorial/Tutorial';
import TeamCrest from '../TeamCrest/TeamCrest';
import {
  SECTION_TUTORIALS,
  hasSeenSection,
  markSectionSeen,
} from '../../utils/tutorials';
import {
  clubThemeVars,
  DEFAULT_PRIMARY,
  DEFAULT_SECONDARY,
} from '../../utils/clubColors';
import { useChronicleWriter } from '../../hooks/useChronicleWriter';
import { useRecapWriter } from '../../hooks/useRecapWriter';
import { useCommentWriter } from '../../hooks/useCommentWriter';
import { useMoraleReview } from '../../hooks/useMoraleReview';
import { useArcWriter } from '../../hooks/useArcWriter';
import styles from './Layout.module.css';
import Icon, { type IconName } from '../Icon/Icon';

interface NavLinkItem {
  to: string;
  label: string;
}

interface NavGroup {
  id: string;
  label: string;
  icon: IconName;
  items: NavLinkItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'clube',
    label: 'Clube',
    icon: 'landmark',
    items: [
      { to: '/squad', label: 'Elenco' },
      { to: '/dados', label: 'Dados do time' },
      { to: '/tactics', label: 'Tática' },
      { to: '/training', label: 'Treinamento' },
      { to: '/transferencias', label: 'Transferências' },
      { to: '/diretoria', label: 'Diretoria' },
      { to: '/financas', label: 'Finanças' },
      { to: '/trofeus', label: 'Sala de troféus' },
    ],
  },
  {
    id: 'jogos',
    label: 'Jogos',
    icon: 'calendar',
    items: [
      { to: '/matches', label: 'Registro de partida' },
      { to: '/calendar', label: 'Calendário' },
      { to: '/competitions', label: 'Competições' },
      { to: '/pulse', label: 'Pulse' },
      { to: '/semana', label: 'Semana no clube' },
    ],
  },
  {
    id: 'social',
    label: 'Social',
    icon: 'chat',
    items: [
      { to: '/social', label: 'ClubOSocial' },
      { to: '/press-conference', label: 'Coletivas' },
      { to: '/ia', label: 'Imprensa com IA' },
      { to: '/conversas', label: 'Conversas' },
    ],
  },
  {
    id: 'manager',
    label: 'Manager',
    icon: 'user',
    items: [
      { to: '/manager', label: 'Pessoal' },
      { to: '/under/metas', label: 'Metas' },
      { to: '/trofeus', label: 'Conquistas' },
    ],
  },
];

const WIP_ROUTES = new Set([
  '/under/metas',
]);

export default function Layout() {
  const { state, resetGame } = useGame();
  useChronicleWriter();
  useRecapWriter();
  useCommentWriter();
  useMoraleReview();
  useArcWriter();
  const { cloudSyncError, lastCloudSyncAt } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sectionTutorial, setSectionTutorial] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const g of NAV_GROUPS) {
      init[g.id] = g.items.some(i => location.pathname === i.to);
    }
    return init;
  });

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!state.started) return;
    const steps = SECTION_TUTORIALS[location.pathname];
    if (steps && !hasSeenSection(location.pathname)) {
      setSectionTutorial(location.pathname);
    }
  }, [location.pathname, state.started]);

  function toggleGroup(id: string) {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  }

  const primary = state.team?.primaryColor ?? DEFAULT_PRIMARY;
  const secondary = state.team?.secondaryColor ?? DEFAULT_SECONDARY;
  const themeStyle = useMemo(
    () => clubThemeVars(primary, secondary) as CSSProperties,
    [primary, secondary],
  );

  const navContent = (
    <>
      <div className={styles.brand}>
        {state.team ? (
          <TeamCrest name={state.team.name} size={26} />
        ) : (
          <span className={styles.brandIcon}>⬡</span>
        )}
        <span className={styles.brandName}>ClubOS</span>
        <button
          type="button"
          className={styles.closeMenu}
          onClick={() => setMenuOpen(false)}
          aria-label="Fechar menu"
        >
          ×
        </button>
      </div>

      {state.team && (
        <div className={styles.club}>
          <div className={styles.clubRow}>
            <TeamCrest name={state.team.name} size={32} />
            <div>
              <p className={styles.clubLabel}>Clube Atual</p>
              <p className={styles.clubName}>{state.team.name}</p>
            </div>
          </div>
          {state.manager && (
            <p className={styles.managerName}>{state.manager.name}</p>
          )}
          <p className={styles.clubSeason}>Temporada {state.season}</p>
        </div>
      )}

      <nav className={styles.nav}>
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `${styles.navItem} ${isActive ? styles.navItemActive : ''}`
          }
        >
          <span className={styles.navIcon}>⊞</span>
          <span>Dashboard</span>
        </NavLink>

        {NAV_GROUPS.map(group => {
          const isOpen = expanded[group.id];
          const hasActive = group.items.some(i => location.pathname === i.to);

          return (
            <div key={group.id} className={styles.navGroup}>
              <button
                type="button"
                className={`${styles.navGroupBtn} ${hasActive ? styles.navGroupActive : ''}`}
                onClick={() => toggleGroup(group.id)}
              >
                <span className={styles.navIcon}><Icon name={group.icon} /></span>
                <span className={styles.navGroupLabel}>{group.label}</span>
                <span className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ''}`}>›</span>
              </button>

              {isOpen && (
                <div className={styles.navSub}>
                  {group.items.map(item => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `${styles.navSubItem} ${isActive ? styles.navSubActive : ''}`
                      }
                    >
                      {item.label}
                      {item.to === '/conversas' && (state.livelife.chats?.unread.length ?? 0) > 0 && (
                        <span className={styles.wipTag}>{state.livelife.chats!.unread.length}</span>
                      )}
                      {WIP_ROUTES.has(item.to) && (
                        <span className={styles.wipTag}>soon</span>
                      )}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className={styles.sidebarFooter}>
        <button className={styles.resetBtn} onClick={resetGame}>
          Reiniciar Carreira
        </button>
      </div>
    </>
  );

  return (
    <div className={styles.root} style={themeStyle}>
      <header className={styles.mobileBar}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={() => setMenuOpen(true)}
          aria-label="Abrir menu"
        >
          <Icon name="menu" size={22} />
        </button>
        <span className={styles.mobileTitle}>{state.team?.name ?? 'ClubOS'}</span>
      </header>

      {menuOpen && (
        <button
          type="button"
          className={styles.overlay}
          onClick={() => setMenuOpen(false)}
          aria-label="Fechar menu"
        />
      )}

      <aside className={`${styles.sidebar} ${menuOpen ? styles.sidebarOpen : ''}`}>
        {navContent}
      </aside>

      <main className={styles.content}>
        {cloudSyncError && (
          <p className={styles.syncError} role="status">
            Nuvem: {cloudSyncError}
            {lastCloudSyncAt
              ? ` · Último sync ok: ${new Date(lastCloudSyncAt).toLocaleString('pt-BR')}`
              : ' · Progresso pode estar só neste aparelho'}
          </p>
        )}
        <Outlet />
      </main>

      {sectionTutorial && SECTION_TUTORIALS[sectionTutorial] && (
        <Tutorial
          steps={SECTION_TUTORIALS[sectionTutorial]}
          onComplete={() => {
            markSectionSeen(sectionTutorial);
            setSectionTutorial(null);
          }}
        />
      )}
    </div>
  );
}
