'use client';

import { useId, useState, type ReactNode } from 'react';

/** Botão secundário discreto que revela a lista de presentes. */
export function GiftToggle({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-7">
      <button type="button" className="btn-ghost text-ink/80" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {open ? 'Fechar lista' : label}
        <svg viewBox="0 0 20 20" className={`h-4 w-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M5 8c1.8 1.7 3.4 3.4 5.2 5.2 1.6-1.9 3.2-3.6 4.9-5.2" />
        </svg>
      </button>
      <div
        id={id}
        className="grid transition-[grid-template-rows,opacity] duration-500 ease-[var(--ease-paper)]"
        style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0 }}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="overflow-hidden">
          <div className="pt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

