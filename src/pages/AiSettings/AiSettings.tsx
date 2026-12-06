import { useState } from 'react';
import { AI_MODELS, loadAiSettings, saveAiSettings, type AiSettings as Settings } from '../../ai/aiSettings';
import { describeAiError, testAiKey } from '../../ai/pressRoom';
import { useGame } from '../../context/GameContext';
import styles from './AiSettings.module.css';

const BACKSTORY_LIMIT = 3000;

export default function AiSettings() {
  const { state, updateTeam } = useGame();
  const backstory = state.team?.aiBackstory ?? '';
  const [settings, setSettings] = useState(loadAiSettings);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);

  function update(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveAiSettings(next);
    setStatus(null);
  }

  async function test() {
    setTesting(true);
    setStatus(null);
    try {
      await testAiKey(settings);
      setStatus({ ok: true, text: 'Chave aceita. O saldo da conta só é conferido na primeira geração.' });
    } catch (error) {
      setStatus({ ok: false, text: describeAiError(error) });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Imprensa com IA</h1>
        <p className={styles.lead}>
          Depois de cada partida, o Claude lê os dados do jogo e escreve manchetes, posts da
          torcida e a coletiva. Você pode responder aos jornalistas com as suas palavras. Sem chave,
          o ClubOS continua com os textos de sempre.
        </p>
      </header>

      <section className={styles.card}>
        <label className={styles.field}>
          <span>Chave da API da Anthropic</span>
          <input
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-..."
            value={settings.apiKey}
            onChange={e => update({ apiKey: e.target.value })}
          />
        </label>

        <label className={styles.field}>
          <span>Modelo</span>
          <select value={settings.model} onChange={e => update({ model: e.target.value as Settings['model'] })}>
            {AI_MODELS.map(m => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.hint})
              </option>
            ))}
          </select>
        </label>

        <label className={styles.toggle}>
          <input type="checkbox" checked={settings.enabled} onChange={e => update({ enabled: e.target.checked })} />
          Usar a IA na coletiva pós-jogo
        </label>

        <div className={styles.actions}>
          <button type="button" onClick={test} disabled={testing || !settings.apiKey.trim()}>
            {testing ? 'Testando…' : 'Testar chave'}
          </button>
          <button type="button" onClick={() => update({ apiKey: '' })} disabled={!settings.apiKey}>
            Apagar chave
          </button>
        </div>

        {status && (
          <p className={status.ok ? styles.ok : styles.error} role="status">
            {status.text}
          </p>
        )}
      </section>

      {state.team && (
        <section className={styles.card}>
          <label className={styles.field}>
            <span>Resumo até aqui (opcional)</span>
            <textarea
              rows={8}
              maxLength={BACKSTORY_LIMIT}
              value={backstory}
              onChange={e => updateTeam({ aiBackstory: e.target.value })}
              placeholder="Ex.: Assumi o clube em julho, na zona de rebaixamento. Ganhamos o clássico na volta, o camisa 9 virou ídolo e a torcida ainda cobra a eliminação na copa."
            />
          </label>
          <p className={styles.note}>
            Para quem começa a usar a IA no meio da temporada: conte o que a imprensa precisa saber.
            Salva sozinho, junto do seu clube, e vai em toda coletiva. {backstory.length}/{BACKSTORY_LIMIT}
          </p>
        </section>
      )}

      <section className={styles.card}>
        <h2>Como conseguir a chave</h2>
        <ol>
          <li>
            Entre em{' '}
            <a href="https://platform.claude.com" target="_blank" rel="noreferrer">
              platform.claude.com
            </a>
            . É uma conta separada da assinatura do claude.ai.
          </li>
          <li>Adicione crédito e defina um limite de gasto.</li>
          <li>Crie uma chave em API Keys e cole no campo acima.</li>
        </ol>
        <p className={styles.note}>
          A chave fica salva só neste navegador, fora do save na nuvem, e precisa ser colada de novo
          em outro aparelho. Não use em computador compartilhado. Os dados da partida são enviados à
          Anthropic para gerar os textos. Os valores por jogo são estimativas.
        </p>
      </section>
    </div>
  );
}
