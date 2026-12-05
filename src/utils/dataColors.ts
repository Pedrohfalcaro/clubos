/** Cores dos gráficos e comparativos: por padrão as do clube (nós = principal, adversário = secundária). */
import type { CSSProperties } from 'react';
import type { Team } from '../types/Team';
import { DEFAULT_PRIMARY, DEFAULT_SECONDARY, hexToRgb, normalizeHex } from './clubColors';

const SURFACE = '#1a1925';
const MIN_CONTRAST = 2.4;

function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)!;
  const [lr, lg, lb] = [r, g, b].map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function lighten(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex)!;
  return `#${[r, g, b]
    .map(v => Math.round(v + (255 - v) * amount).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Clareia só o necessário para a cor não sumir no fundo escuro. */
export function readableOnDark(hex: string): string {
  let color = hex;
  for (let step = 1; step <= 10 && contrast(color, SURFACE) < MIN_CONTRAST; step++) {
    color = lighten(hex, step / 10);
  }
  return color;
}

export interface DataColors {
  us: string;
  them: string;
}

/** Cores escolhidas (ou as do clube), sem o ajuste de leitura. */
export function chosenDataColors(team?: Team | null): DataColors {
  return {
    us: normalizeHex(team?.dataColors?.us ?? team?.primaryColor ?? DEFAULT_PRIMARY, DEFAULT_PRIMARY),
    them: normalizeHex(team?.dataColors?.them ?? team?.secondaryColor ?? DEFAULT_SECONDARY, DEFAULT_SECONDARY),
  };
}

export function dataColorVars(team?: Team | null): CSSProperties {
  const { us, them } = chosenDataColors(team);
  return { '--us': readableOnDark(us), '--them': readableOnDark(them) } as CSSProperties;
}
