'use client';

export interface EditableLink {
  label: string;
  url: string;
}

export const MAX_LINKS = 6;

/** Lista editável de links de loja (nome da loja opcional + URL). */
export function StoreLinksEditor({
  links,
  onChange,
  onUrlBlur,
}: {
  links: EditableLink[];
  onChange: (next: EditableLink[]) => void;
  /** Chamado ao sair do campo de URL da primeira loja (usado para puxar foto/título). */
  onUrlBlur?: (url: string) => void;
}) {
  const update = (i: number, patch: Partial<EditableLink>) =>
    onChange(links.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  return (
    <div className="space-y-2">
      {links.map((l, i) => (
        <div key={i} className="flex gap-2">
          <input
            value={l.label}
            onChange={(e) => update(i, { label: e.target.value })}
            maxLength={40}
            placeholder="Loja (opcional)"
            aria-label={`Nome da loja ${i + 1}`}
            className="field w-32 shrink-0 py-2 text-xs sm:w-40"
          />
          <input
            type="url"
            value={l.url}
            onChange={(e) => update(i, { url: e.target.value })}
            onBlur={() => i === 0 && onUrlBlur?.(l.url)}
            placeholder="https://..."
            aria-label={`Link da loja ${i + 1}`}
            className="field min-w-0 flex-1 py-2 text-xs"
          />
          {links.length > 1 && (
            <button
              type="button"
              onClick={() => onChange(links.filter((_, idx) => idx !== i))}
              className="shrink-0 rounded-full px-2 text-sm text-ink/40 hover:text-brick"
              aria-label={`Remover loja ${i + 1}`}
            >
              ✕
            </button>
          )}
        </div>
      ))}
      {links.length < MAX_LINKS && (
        <button
          type="button"
          onClick={() => onChange([...links, { label: '', url: '' }])}
          className="text-xs font-semibold text-brick underline underline-offset-4"
        >
          + adicionar outra loja
        </button>
      )}
    </div>
  );
}

/** Só os links preenchidos com http(s), prontos para enviar ao servidor. */
export function filledLinks(links: EditableLink[]): EditableLink[] {
  return links
    .map((l) => ({ label: l.label.trim(), url: l.url.trim() }))
    .filter((l) => /^https?:\/\//i.test(l.url));
}
