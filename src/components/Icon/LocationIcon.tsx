import type { MatchLocation } from '../../types/Match';
import Icon from './Icon';

/** Casa / Fora como ícone; campo neutro (ou outro valor) não renderiza nada. */
export default function LocationIcon({ location }: { location: MatchLocation }) {
  if (location === 'home') return <Icon name="home" title="Casa" />;
  if (location === 'away') return <Icon name="away" title="Fora" />;
  return <>—</>;
}
