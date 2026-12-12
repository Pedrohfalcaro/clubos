import { useRef, useState } from 'react';
import type { PostKind } from '../../types/Social';
import type { PublishInput } from './useSocialActions';
import styles from './Social.module.css';

const MAX_LEN = 280;
const MAX_IMAGE_BYTES = 1_200_000;

interface KindDef {
  id: PostKind;
  label: string;
  hint: string;
  placeholder: string;
  starters: string[];
}

const KINDS: Record<PostKind, KindDef> = {
  celebration: {
    id: 'celebration',
    label: 'Comemoração',
    hint: 'Vitória, título, marca histórica… a torcida entra na festa.',
    placeholder: 'Que noite! Parabéns a todo o grupo e à torcida…',
    starters: ['Vitória merecida! Obrigado, torcida!', 'Mais um passo na nossa história. 🏆', 'Grupo gigante, resultado à altura!'],
  },
  signing: {
    id: 'signing',
    label: 'Contratação',
    hint: 'Anuncia o reforço — além dos comentários, sai uma manchete com o nome dele.',
    placeholder: 'Seja bem-vindo! Vai ajudar muito nossa caminhada…',
    starters: ['Bem-vindo ao clube! Vamos juntos.', 'Mais um reforço para a temporada!'],
  },
  thanks: {
    id: 'thanks',
    label: 'Agradecimento',
    hint: 'Para a torcida, o elenco, a diretoria ou quem merece.',
    placeholder: 'Obrigado pelo apoio de sempre…',
    starters: ['Obrigado pelo apoio de sempre, torcida!', 'Gratidão a este grupo e à diretoria.'],
  },
  announcement: {
    id: 'announcement',
    label: 'Comunicado',
    hint: 'Uma mensagem séria: mudança, aviso ou posicionamento.',
    placeholder: 'Quero esclarecer algumas coisas à torcida…',
    starters: ['Quero deixar claro o nosso posicionamento.', 'Nos próximos dias teremos novidades.'],
  },
  custom: {
    id: 'custom',
    label: 'Personalizado',
    hint: 'Texto livre — bastidor, mensagem, o que você quiser.',
    placeholder: 'Fala do vestiário, mensagem aos torcedores…',
    starters: [],
  },
};

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selecione um arquivo de imagem.'));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(new Error('Imagem muito grande (máx. ~1,2 MB).'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
    reader.readAsDataURL(file);
  });
}

interface Props {
  kinds: PostKind[];
  /** Hashtag institucional adicionada se o texto não tiver nenhuma. */
  hashtag?: string;
  onPublish: (input: PublishInput) => void;
}

export default function PostComposer({ kinds, hashtag, onPublish }: Props) {
  const [kind, setKind] = useState<PostKind>(kinds[0]);
  const [draft, setDraft] = useState('');
  const [signName, setSignName] = useState('');
  const [signFrom, setSignFrom] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const def = KINDS[kind];
  const isSigning = kind === 'signing';

  async function onPickImage(file: File | null) {
    setImageError('');
    if (!file) return;
    try {
      setImageDataUrl(await readImageAsDataUrl(file));
    } catch (err) {
      setImageDataUrl(null);
      setImageError(err instanceof Error ? err.message : 'Imagem inválida.');
    }
  }

  const name = signName.trim();
  const canPublish = isSigning ? !!name : Boolean(draft.trim() || imageDataUrl);

  function publish() {
    if (!canPublish) return;
    let text = draft.trim();
    if (isSigning && !text) text = `Bem-vindo, ${name}! Que seja o começo de uma grande história.`;
    if (!text) text = '📷';
    if (hashtag && !/#\w/.test(text)) text = `${text} ${hashtag}`;
    onPublish({
      kind,
      text: text.slice(0, MAX_LEN),
      imageDataUrl: imageDataUrl ?? undefined,
      signing: isSigning ? { name, from: signFrom.trim() || undefined } : undefined,
    });
    setDraft('');
    setSignName('');
    setSignFrom('');
    setImageDataUrl(null);
    setImageError('');
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <aside className={styles.composer}>
      <h2 className={styles.composerTitle}>Publicar</h2>

      <div className={styles.kindRow} role="tablist" aria-label="Tipo de post">
        {kinds.map(k => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            className={`${styles.kindBtn} ${kind === k ? styles.kindBtnOn : ''}`}
            onClick={() => setKind(k)}
          >
            {KINDS[k].label}
          </button>
        ))}
      </div>
      <p className={styles.composerHint}>{def.hint}</p>

      {isSigning && (
        <div className={styles.signFields}>
          <input
            className={styles.field}
            value={signName}
            maxLength={60}
            placeholder="Nome do contratado *"
            onChange={e => setSignName(e.target.value)}
          />
          <input
            className={styles.field}
            value={signFrom}
            maxLength={60}
            placeholder="Vindo de (opcional)"
            onChange={e => setSignFrom(e.target.value)}
          />
        </div>
      )}

      {def.starters.length > 0 && (
        <div className={styles.starters}>
          {def.starters.map(s => (
            <button key={s} type="button" className={styles.starter} onClick={() => setDraft(s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      <textarea
        className={styles.textarea}
        value={draft}
        maxLength={MAX_LEN}
        placeholder={def.placeholder}
        onChange={e => setDraft(e.target.value)}
      />

      {imageDataUrl && (
        <div className={styles.imagePreviewWrap}>
          <img className={styles.imagePreview} src={imageDataUrl} alt="Prévia" />
          <button
            type="button"
            className={styles.removeImage}
            onClick={() => {
              setImageDataUrl(null);
              if (fileRef.current) fileRef.current.value = '';
            }}
          >
            Remover imagem
          </button>
        </div>
      )}

      {imageError && <p className={styles.imageError}>{imageError}</p>}

      <div className={styles.composerActions}>
        <div className={styles.composerLeft}>
          <label className={styles.imageBtn}>
            Imagem
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={e => onPickImage(e.target.files?.[0] ?? null)}
            />
          </label>
          <span className={styles.charCount}>
            {draft.trim().length}/{MAX_LEN}
          </span>
        </div>
        <button type="button" className={styles.publishBtn} disabled={!canPublish} onClick={publish}>
          Publicar
        </button>
      </div>
    </aside>
  );
}
