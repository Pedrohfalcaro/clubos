/**
 * Escudos pela TheSportsDB (chave pública gratuita). A busca devolve um clube por
 * vez e o limite é baixo, por isso as consultas entram numa fila e ficam em cache.
 */
const ENDPOINT = 'https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=';
const GAP_MS = 2100;

export interface FoundTeam {
  name: string;
  country: string;
  badge: string;
}

export function crestKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const cache = new Map<string, Promise<FoundTeam | null>>();
let queue: Promise<unknown> = Promise.resolve();
let lastRequest = 0;

async function request(name: string): Promise<FoundTeam | null> {
  const wait = lastRequest + GAP_MS - Date.now();
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  lastRequest = Date.now();
  const response = await fetch(ENDPOINT + encodeURIComponent(name));
  if (!response.ok) throw new Error(`TheSportsDB HTTP ${response.status}`);
  const data = (await response.json()) as {
    teams?: { strTeam: string; strCountry: string; strSport: string; strBadge: string | null }[] | null;
  };
  const team = data.teams?.find(t => t.strSport === 'Soccer' && t.strBadge);
  return team ? { name: team.strTeam, country: team.strCountry, badge: `${team.strBadge}/tiny` } : null;
}

export function searchTeam(name: string): Promise<FoundTeam | null> {
  const key = crestKey(name);
  if (key.length < 3) return Promise.resolve(null);
  let found = cache.get(key);
  if (!found) {
    const next = queue.then(() => request(name.trim()));
    queue = next.catch(() => undefined);
    // Falha de rede não fica em cache
    found = next.catch(() => {
      cache.delete(key);
      return null;
    });
    cache.set(key, found);
  }
  return found;
}
