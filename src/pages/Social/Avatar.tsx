import styles from './Social.module.css';

function hue(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return h;
}

function initials(name: string): string {
  const clean = name.replace(/^@/, '').replace(/[_.]+/g, ' ').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase();
}

interface Props {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  square?: boolean;
}

export default function Avatar({ name, size = 'md', square }: Props) {
  const h = hue(name);
  return (
    <span
      className={`${styles.avatar} ${styles[`avatar_${size}`]} ${square ? styles.avatarSquare : ''}`}
      style={{
        background: `linear-gradient(135deg, hsl(${h} 55% 38%), hsl(${(h + 40) % 360} 60% 24%))`,
      }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
