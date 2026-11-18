'use client';

import { useMemo, useState, useTransition } from 'react';
import type { Rsvp } from '@/lib/repo';
import { PRICING, formatBRL } from '@/lib/rsvp';
import { deleteRsvpAction } from './actions';

type Filter = 'all' | 'yes' | 'no';

function formatPhone(n: string) {
  const d = n.startsWith('55') ? n.slice(2) : n;
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `+${n}`;
}

export function RsvpTable({ rsvps }: { rsvps: Rsvp[] }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [pending, start] = useTransition();

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rsvps.filter((r) => {
      if (filter === 'yes' && !r.attending) return false;
      if (filter === 'no' && r.attending) return false;
      if (!term) return true;
      return (
        r.fullName.toLowerCase().includes(term) ||
        r.whatsapp.includes(term.replace(/\D/g, '') || '§') ||
        r.companionNames.some((n) => n.toLowerCase().includes(term)) ||
        (r.inviteLabel ?? '').toLowerCase().includes(term)
      );
    });
  }, [rsvps, q, filter]);

  function remove(r: Rsvp) {
    if (!confirm(`Excluir a resposta de ${r.fullName}? Isso não pode ser desfeito.`)) return;
    start(() => deleteRsvpAction(r.id));
  }

  return (
    <div className={`mt-4 ${pending ? 'opacity-60' : ''}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input className="field sm:max-w-xs" placeholder="Buscar por nome, telefone..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
        <div className="flex gap-1 rounded-full bg-ink/5 p-1 text-sm font-semibold" role="tablist">
          {([
            ['all', 'Todos'],
            ['yes', 'Vão'],
            ['no', 'Não vão'],
          ] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`rounded-full px-4 py-2 transition-colors ${filter === k ? 'bg-cream text-ink shadow-sm' : 'text-ink/55 hover:text-ink'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-ink/20 px-5 py-10 text-center text-ink/55">
          {rsvps.length === 0 ? 'Nenhuma resposta ainda. Assim que alguém confirmar, aparece aqui!' : 'Nada encontrado com esse filtro.'}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-ink/8 overflow-hidden rounded-2xl bg-[#fdf8f1] ring-1 ring-ink/5">
          {list.map((r) => {
            const adults = r.attending ? 1 + r.extraAdults : 0;
            const value = adults * PRICING.adult + (r.attending ? r.children : 0) * PRICING.child;
            return (
              <li key={r.id} className="p-4 sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {r.fullName}
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${r.attending ? 'bg-emerald-700/10 text-emerald-800' : 'bg-ink/8 text-ink/60'}`}>
                        {r.attending ? 'vai' : 'não vai'}
                      </span>
                      {r.inviteLabel && <span className="rounded-full bg-brick/10 px-2.5 py-0.5 text-xs font-semibold text-wine">convite: {r.inviteLabel}</span>}
                    </p>
                    <a href={`https://wa.me/${r.whatsapp}`} target="_blank" rel="noopener noreferrer" className="text-sm text-ink/60 hover:text-brick">
                      {formatPhone(r.whatsapp)}
                    </a>
                    {r.attending && r.companionNames.length > 0 && (
                      <p className="mt-1.5 text-sm text-ink/75">
                        <span className="text-ink/45">Com: </span>
                        {r.companionNames.map((n, i) => (
                          <span key={i}>
                            {i > 0 && ', '}
                            {n}
                            {i >= r.extraAdults && <span className="text-ink/45"> (criança)</span>}
                          </span>
                        ))}
                      </p>
                    )}
                    {r.message && <p className="mt-1.5 text-sm text-ink/70 italic">“{r.message}”</p>}
                  </div>
                  <div className="flex items-center gap-4 text-right">
                    {r.attending && (
                      <div className="text-sm">
                        <p className="text-ink/70 tabular-nums">
                          {adults} adulto{adults > 1 ? 's' : ''}
                          {r.children > 0 && ` · ${r.children} criança${r.children > 1 ? 's' : ''}`}
                        </p>
                        <p className="font-semibold text-ink tabular-nums">{formatBRL(value)}</p>
                      </div>
                    )}
                    <button onClick={() => remove(r)} className="rounded-full p-2 text-ink/35 transition-colors hover:bg-brick/10 hover:text-brick" aria-label={`Excluir resposta de ${r.fullName}`}>
                      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" /></svg>
                    </button>
                  </div>
                </div>
                <p className="mt-2 text-xs text-ink/40">
                  {r.updatedAt !== r.createdAt ? 'atualizado em ' : 'respondido em '}
                  {new Date(r.updatedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

