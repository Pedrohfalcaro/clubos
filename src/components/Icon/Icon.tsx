import type { CSSProperties, ReactNode } from 'react';

/**
 * Biblioteca única de ícones do ClubOS (SVG inline, sem dependência externa).
 * Substitui os emojis na UI: herdam `color` do contexto (currentColor), exceto
 * os que têm cor semântica própria (cartões, substituição, gol contra).
 */
export type IconName =
  // Partida
  | 'goal'
  | 'penalty'
  | 'own_goal'
  | 'assist'
  | 'yellow_card'
  | 'red_card'
  | 'sub'
  | 'sub_in'
  | 'sub_out'
  | 'injury'
  | 'ban'
  | 'home'
  | 'away'
  // Gerais
  | 'star'
  | 'check'
  | 'close'
  | 'plus'
  | 'minus'
  | 'alert'
  | 'lock'
  | 'menu'
  | 'edit'
  | 'play'
  | 'pause'
  | 'fullscreen'
  | 'camera'
  | 'wrench'
  | 'settings'
  // Navegação / seções
  | 'calendar'
  | 'users'
  | 'user'
  | 'chart'
  | 'globe'
  | 'chat'
  | 'clipboard'
  | 'trophy'
  | 'medal'
  | 'landmark'
  // Finanças
  | 'ticket'
  | 'plane'
  | 'stadium'
  | 'briefcase'
  | 'document'
  | 'transfer'
  | 'banknote'
  | 'trending_down';

const BALL_DETAILS = 'M12 7.5V2.2M15.4 10l5.1-2M14.1 14l3.2 5M9.9 14l-3.2 5M8.6 10l-5.1-2';

function Ball({ scale = 1 }: { scale?: number }) {
  const t = scale === 1 ? undefined : `translate(${12 - 12 * scale} ${12 - 12 * scale}) scale(${scale})`;
  return (
    <g transform={t}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 7.5l3.4 2.5-1.3 4H9.9l-1.3-4z" fill="currentColor" />
      <path d={BALL_DETAILS} />
    </g>
  );
}

const RED = '#ef4444';
const GREEN = '#22c55e';
const YELLOW = '#facc15';

interface Glyph {
  /** Ícone preenchido (em vez de traço). */
  filled?: boolean;
  node: ReactNode;
}

const GLYPHS: Record<IconName, Glyph> = {
  goal: { node: <Ball /> },
  penalty: {
    node: (
      <>
        <rect x="1.5" y="3" width="21" height="18" rx="4" />
        <Ball scale={0.55} />
      </>
    ),
  },
  own_goal: { node: <g style={{ color: RED }} stroke={RED}><Ball /></g> },
  assist: {
    filled: true,
    node: <path d="M3 3h6v8l7.5 2.2c2.6.8 4.5 2.2 4.5 4.3V20H3zM6 17h2v1.5H6zm4 0h2v1.5h-2zm4 0h2v1.5h-2z" fillRule="evenodd" />,
  },
  yellow_card: { filled: true, node: <rect x="5" y="2.5" width="14" height="19" rx="2.5" fill={YELLOW} /> },
  red_card: { filled: true, node: <rect x="5" y="2.5" width="14" height="19" rx="2.5" fill={RED} /> },
  sub: {
    node: (
      <>
        <path d="M8 20V5M4 9l4-4 4 4" stroke={GREEN} />
        <path d="M16 4v15M12 15l4 4 4-4" stroke={RED} />
      </>
    ),
  },
  sub_in: { node: <path d="M12 20V5M6 11l6-6 6 6" stroke={GREEN} /> },
  sub_out: { node: <path d="M12 4v15M6 13l6 6 6-6" stroke={RED} /> },
  injury: { filled: true, node: <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" /> },
  ban: { node: <><circle cx="12" cy="12" r="10" /><path d="m4.9 4.9 14.2 14.2" /></> },
  home: { node: <><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M9 22V12h6v10" /></> },
  away: {
    node: <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />,
  },
  star: { filled: true, node: <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" /> },
  check: { node: <path d="M20 6 9 17l-5-5" /> },
  close: { node: <path d="M18 6 6 18M6 6l12 12" /> },
  plus: { node: <path d="M5 12h14M12 5v14" /> },
  minus: { node: <path d="M5 12h14" /> },
  alert: { node: <><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4M12 17h.01" /></> },
  lock: { node: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></> },
  menu: { node: <path d="M4 6h16M4 12h16M4 18h16" /> },
  edit: { node: <><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" /></> },
  play: { filled: true, node: <polygon points="6,3 20,12 6,21" /> },
  pause: { filled: true, node: <><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></> },
  fullscreen: { node: <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" /> },
  camera: { node: <><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" /><circle cx="12" cy="13" r="3" /></> },
  wrench: { node: <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z" /> },
  settings: { node: <path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" /> },
  calendar: { node: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></> },
  users: { node: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></> },
  user: { node: <><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></> },
  chart: { node: <path d="M3 3v18h18M18 17V9M13 17V5M8 17v-3" /> },
  globe: { node: <><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></> },
  chat: { node: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /> },
  clipboard: { node: <><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01" /></> },
  trophy: { node: <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z" /> },
  medal: { node: <><path d="M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15M11 12 5.12 2.2M13 12l5.88-9.8M8 7h8" /><circle cx="12" cy="17" r="5" /></> },
  landmark: { node: <path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4z" /> },
  ticket: { node: <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2M13 17v2M13 11v2" /> },
  plane: {
    node: <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />,
  },
  stadium: { node: <><ellipse cx="12" cy="8" rx="9" ry="4" /><path d="M3 8v8c0 2.2 4 4 9 4s9-1.8 9-4V8M8 12.5v7M16 12.5v7" /></> },
  briefcase: { node: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></> },
  document: { node: <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5zM14 2v6h6M16 13H8M16 17H8M10 9H8" /> },
  transfer: { node: <path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4" /> },
  banknote: { node: <><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" /></> },
  trending_down: { node: <path d="M22 17l-8.5-8.5-5 5L2 7M16 17h6v-6" /> },
};

interface IconProps {
  name: IconName;
  /** Tamanho (px ou unidade CSS). Padrão `1em` — acompanha o texto ao redor. */
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  /** Rótulo acessível. Sem `title` o ícone é decorativo (aria-hidden). */
  title?: string;
}

export default function Icon({ name, size = '1em', className, style, title }: IconProps) {
  const glyph = GLYPHS[name];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      style={{ display: 'inline-block', verticalAlign: '-0.15em', flexShrink: 0, ...style }}
      fill={glyph.filled ? 'currentColor' : 'none'}
      stroke={glyph.filled ? 'none' : 'currentColor'}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      {glyph.node}
    </svg>
  );
}
