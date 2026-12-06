/** Importação de recordes em lote, a partir de um JSON colado ou de um arquivo. */
import type { Match } from '../types/Match';
import type { Player } from '../types/Player';
import type { RecordEntry, RecordMetric, RecordScope, RecordTable } from '../types/Records';
import { crestKey as normalize } from '../services/teamCrests';
import { uid } from './matchEvents';
import { isForeignPlayer, playerCumulativeValue, sortAndCapEntries } from './records';

export const RECORD_IMPORT_EXAMPLE = `[
  {
    "tabela": "Artilheiros",
    "categoria": "gols",
    "lista": [
      { "nome": "Nome do ídolo", "valor": 152 },
      { "nome": "Outro craque", "valor": 98 }
    ]
  },
  {
    "tabela": "Quem mais jogou",
    "categoria": "jogos",
    "lista": [{ "nome": "Capitão histórico", "valor": 410 }]
  }
]`;

const METRICS: Record<string, RecordMetric> = {
  gols: 'goals',
  goals: 'goals',
  assistencias: 'assists',
  assists: 'assists',
  participacoes: 'goalContributions',
  'participacoes em gol': 'goalContributions',
  goalcontributions: 'goalContributions',
  jogos: 'appearances',
  partidas: 'appearances',
  appearances: 'appearances',
  titular: 'starts',
  'jogos como titular': 'starts',
  starts: 'starts',
  'gols em casa': 'homeGoals',
  homegoals: 'homeGoals',
};

export interface RecordImportResult {
  tables: RecordTable[];
  /** Nomes gravados. */
  imported: number;
  /** Quantos ficaram ligados a um atleta do elenco (valor se atualiza sozinho). */
  linked: number;
  problems: string[];
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => !!value && typeof value === 'object' && !Array.isArray(value);
const pick = (obj: Json, ...keys: string[]) => keys.map(k => obj[k]).find(v => v != null);

export function importRecords(
  text: string,
  context: {
    tables: RecordTable[];
    players: Player[];
    matches: Match[];
    homeNationality?: string;
    /** Destino quando o JSON é só a lista de nomes. */
    targetId?: string;
  },
): RecordImportResult {
  const fail = (message: string): RecordImportResult => ({
    tables: context.tables,
    imported: 0,
    linked: 0,
    problems: [message],
  });

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail('O texto não é um JSON válido. Confira vírgulas, aspas e colchetes.');
  }

  const items = Array.isArray(data) ? data : [data];
  const bare = items.length > 0 && items.every(i => isObject(i) && pick(i, 'nome', 'name') != null && !pick(i, 'lista', 'entries'));
  let blocks: unknown[] = items;
  if (bare) {
    const target = context.tables.find(t => t.id === context.targetId);
    if (!target) return fail('Esse JSON é só uma lista de nomes: escolha em qual tabela ela entra.');
    blocks = [{ tabela: target.name, lista: items }];
  }

  const tables = [...context.tables];
  const problems: string[] = [];
  let imported = 0;
  let linked = 0;

  for (const block of blocks) {
    if (!isObject(block)) {
      problems.push('Há um item que não é uma tabela.');
      continue;
    }
    const name = String(pick(block, 'tabela', 'table', 'name') ?? '').trim();
    const list = pick(block, 'lista', 'entries');
    if (!name || !Array.isArray(list)) {
      problems.push('Cada tabela precisa de "tabela" e "lista".');
      continue;
    }

    let index = tables.findIndex(t => normalize(t.name) === normalize(name));
    if (index < 0) {
      const raw = String(pick(block, 'categoria', 'metric') ?? '');
      const metric = METRICS[normalize(raw)];
      if (!metric) {
        problems.push(`"${name}": categoria "${raw}" desconhecida. Use gols, assistencias, participacoes, jogos, titular ou gols em casa.`);
        continue;
      }
      const foreign = normalize(String(pick(block, 'elegibilidade', 'scope') ?? '')).match(/estrangeir|foreign/);
      const scope: RecordScope = foreign ? 'foreign' : 'all';
      index = tables.push({ id: uid(), name, metric, scope, entries: [] }) - 1;
    }

    const table = tables[index];
    let entries: RecordEntry[] = [...table.entries];
    for (const item of list) {
      const label = isObject(item) ? String(pick(item, 'nome', 'name') ?? '').trim() : '';
      if (!label) {
        problems.push(`"${name}": há um item sem "nome".`);
        continue;
      }
      const rawValue = pick(item as Json, 'valor', 'value');
      const value = rawValue == null ? null : Number(rawValue);
      if (value != null && (!Number.isFinite(value) || value < 0)) {
        problems.push(`"${name}": valor inválido para ${label}.`);
        continue;
      }
      const player = context.players.find(
        p => normalize(p.name) === normalize(label) && (table.scope !== 'foreign' || isForeignPlayer(p, context.homeNationality)),
      );
      const total = player ? playerCumulativeValue(player, table.metric, context.matches) : 0;
      // Liga ao elenco só quando o ClubOS já conta pelo menos o mesmo que o JSON
      const link = player && (value == null || total >= value) ? player : null;
      if (!link && value == null) {
        problems.push(`"${name}": ${label} não está no elenco, então precisa de "valor".`);
        continue;
      }
      entries = entries.filter(e => normalize(e.label) !== normalize(label));
      entries.push(
        link
          ? { id: uid(), label: link.name, playerId: link.id, value: total }
          : { id: uid(), label, value: Math.round(value!) },
      );
      imported += 1;
      if (link) linked += 1;
    }
    tables[index] = { ...table, entries: sortAndCapEntries(entries) };
  }

  return { tables, imported, linked, problems };
}
