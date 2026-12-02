'use client';

import { useId, useState, type CSSProperties, type ReactNode } from 'react';

/** Revela suavemente qualquer conteúdo complementar (fotos extras, carta completa ou paleta) mantendo o HTML renderizado no servidor. */
export function ProgressiveReveal({
  openLabel,
  closeLabel,
  buttonVariant = 'link',
  children,
}: {
  openLabel: string;
  closeLabel: string;
  buttonVariant?: 'link' | 'ghost';
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <div className="mt-5">
      <div
        id={id}
        className="grid transition-[grid-template-rows,opacity] duration-500 ease-[var(--ease-paper)]"
        style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0 } as CSSProperties}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="overflow-hidden">
          <div className="pb-4">{children}</div>
        </div>
      </div>

      <div className={buttonVariant === 'ghost' ? 'mt-3 text-center' : ''}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className={
            buttonVariant === 'ghost'
              ? 'btn-ghost min-h-11 px-5 text-sm text-ink/80'
              : 'inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brick underline decoration-brick/45 decoration-wavy underline-offset-4 transition-colors hover:text-wine'
          }
        >
          <span>{open ? closeLabel : openLabel}</span>
          <span aria-hidden="true">{open ? '↑' : '↓'}</span>
        </button>
      </div>
    </div>
  );
}
