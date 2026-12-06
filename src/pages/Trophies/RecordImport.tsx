import { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { importRecords, RECORD_IMPORT_EXAMPLE } from '../../utils/recordImport';
import styles from './Trophies.module.css';

export default function RecordImport() {
  const { state, setRecordTables } = useGame();
  const [text, setText] = useState('');
  const [targetId, setTargetId] = useState('');
  const [report, setReport] = useState<string[]>([]);

  function run() {
    const result = importRecords(text, {
      tables: state.records,
      players: state.players,
      matches: state.matches,
      homeNationality: state.team?.homeNationality,
      targetId,
    });
    if (result.imported) {
      setRecordTables(result.tables);
      setText('');
    }
    const fixed = result.imported - result.linked;
    setReport([
      ...(result.imported
        ? [`${result.imported} nome(s) importado(s): ${result.linked} ligado(s) ao elenco, ${fixed} com valor fixo.`]
        : []),
      ...result.problems,
    ]);
  }

  return (
    <div className={styles.form}>
      <h2 className={styles.formTitle}>Importar recordes (JSON)</h2>
      <p className={styles.formHint}>
        Cole a lista toda de uma vez. Tabela com o mesmo nome é atualizada; nova é criada. Para quem
        está no elenco, deixe sem "valor" que o ClubOS conta sozinho.
      </p>
      <textarea
        className={styles.input}
        rows={10}
        spellCheck={false}
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={RECORD_IMPORT_EXAMPLE}
        aria-label="JSON dos recordes"
      />
      <label className={styles.label}>
        Ou escolha um arquivo
        <input
          type="file"
          accept=".json,application/json"
          onChange={async e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) setText(await file.text());
          }}
        />
      </label>
      {state.records.length > 0 && (
        <label className={styles.label}>
          Se o JSON for só a lista de nomes, colocar em
          <select className={styles.input} value={targetId} onChange={e => setTargetId(e.target.value)}>
            <option value="">Selecione…</option>
            {state.records.map(t => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className={styles.headerActions}>
        <button type="button" className={styles.btnPrimary} onClick={run} disabled={!text.trim()}>
          Importar
        </button>
        <button type="button" className={styles.btnGhost} onClick={() => setText(RECORD_IMPORT_EXAMPLE)}>
          Usar o exemplo
        </button>
      </div>
      {report.map(line => (
        <p key={line} className={styles.formHint} role="status">
          {line}
        </p>
      ))}
    </div>
  );
}
