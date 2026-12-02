'use client';

import { useMemo, useState, useTransition } from 'react';
import type { Rsvp } from '@/lib/repo';
import { PRICING, formatBRL } from '@/lib/rsvp';
import { deleteRsvpAction, updateRsvpAdminAction } from './actions';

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
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editAttending, setEditAttending] = useState(true);
  const [editExtraAdults, setEditExtraAdults] = useState(0);
  const [editChildren, setEditChildren] = useState(0);
  const [editCompanionsText, setEditCompanionsText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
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

  function startEdit(r: Rsvp) {
    setEditError(null);
    setEditingId(r.id);
    setEditName(r.fullName);
    setEditAttending(r.attending);
    setEditExtraAdults(r.extraAdults);
    setEditChildren(r.children);
    setEditCompanionsText(r.companionNames.join(', '));
  }

  function saveEdit(id: number) {
    setEditError(null);
    const companionNames = editCompanionsText
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    start(async () => {
      const res = await updateRsvpAdminAction(id, {
        fullName: editName,
        attending: editAttending,
        extraAdults: editExtraAdults,
        children: editChildren,
        companionNames,
      });
      if (res.error) setEditError(res.error);
      else setEditingId(null);
    });
  }

  function remove(r: Rsvp) {
    if (!window.confirm(`Excluir a resposta de ${r.fullName}? Isso não pode ser desfeito.`)) return;
    start(() => deleteRsvpAction(r.id));
  }

  return (
    <div className={`mt-4 ${pending ? 'opacity-60' : ''}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          className="field sm:max-w-xs"
          placeholder="Buscar por nome, acompanhante, telefone..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Buscar"
        />
        <div className="flex gap-1 rounded-full bg-ink/5 p-1 text-sm font-semibold" role="tablist">
          {([
            ['all', 'Todos'],
            ['yes', 'Vão'],
            ['no', 'Não vão'],
          ] as const).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={filter === k}
              onClick={() => setFilter(k)}
              className={`rounded-full px-4 py-2 transition-colors ${
                filter === k ? 'bg-cream text-ink shadow-xs' : 'text-ink/55 hover:text-ink'
              }`}
            >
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
            const isEditing = editingId === r.id;

            return (
              <li key={r.id} className="p-4 sm:px-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {r.fullName}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          r.attending ? 'bg-emerald-700/10 text-emerald-800' : 'bg-ink/8 text-ink/60'
                        }`}
                      >
                        {r.attending ? 'vai' : 'não vai'}
                      </span>
                      {r.inviteLabel && (
                        <span className="rounded-full bg-brick/10 px-2.5 py-0.5 text-xs font-semibold text-wine">
                          convite: {r.inviteLabel}
                        </span>
                      )}
                    </p>
                    {r.whatsapp ? (
                      <a
                        href={`https://wa.me/${r.whatsapp}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-ink/60 hover:text-brick"
                      >
                        {formatPhone(r.whatsapp)}
                      </a>
                    ) : (
                      <span className="text-xs text-ink/40">confirmado pelo site</span>
                    )}
                    {r.attending && r.companionNames.length > 0 && (
                      <p className="mt-1.5 text-sm text-ink/75">
                        <span className="text-ink/45">Incluídos: </span>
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

                  <div className="flex items-center gap-3 text-right">
                    {r.attending && (
                      <div className="text-sm">
                        <p className="text-ink/70 tabular-nums">
                          {adults} adulto{adults > 1 ? 's' : ''}
                          {r.children > 0 && ` · ${r.children} criança${r.children > 1 ? 's' : ''}`}
                        </p>
                        <p className="font-semibold text-ink tabular-nums">{formatBRL(value)}</p>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : startEdit(r))}
                      className="rounded-full border border-ink/15 px-3 py-1 text-xs font-semibold text-ink/70 transition-colors hover:border-brick hover:text-brick"
                    >
                      {isEditing ? 'Cancelar' : 'Ajustar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(r)}
                      className="rounded-full p-2 text-ink/35 transition-colors hover:bg-brick/10 hover:text-brick"
                      aria-label={`Excluir resposta de ${r.fullName}`}
                    >
                      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Editor rápido para os noivos ajustarem duplicatas, adultos ou crianças */}
                {isEditing && (
                  <div className="mt-4 space-y-3 rounded-xl border border-dashed border-ink/20 bg-cream/75 p-4">
                    <div className="grid gap-3 sm:grid-cols-[1.4fr_auto_6.5rem_6.5rem] sm:items-end">
                      <div>
                        <label className="block text-xs font-semibold text-ink">Nome principal</label>
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="field mt-1 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-ink">Presença</label>
                        <select
                          value={editAttending ? 'yes' : 'no'}
                          onChange={(e) => setEditAttending(e.target.value === 'yes')}
                          className="field mt-1 py-2 text-sm"
                        >
                          <option value="yes">Vai comparecer</option>
                          <option value="no">Não poderá ir</option>
                        </select>
                      </div>
                      {editAttending && (
                        <>
                          <div>
                            <label className="block text-xs font-semibold text-ink">Adultos extras</label>
                            <input
                              type="number"
                              min={0}
                              max={12}
                              value={editExtraAdults}
                              onChange={(e) => setEditExtraAdults(Math.max(0, Number(e.target.value) || 0))}
                              className="field mt-1 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-ink">Crianças</label>
                            <input
                              type="number"
                              min={0}
                              max={12}
                              value={editChildren}
                              onChange={(e) => setEditChildren(Math.max(0, Number(e.target.value) || 0))}
                              className="field mt-1 py-2 text-sm"
                            />
                          </div>
                        </>
                      )}
                    </div>

                    {editAttending && (editExtraAdults > 0 || editChildren > 0) && (
                      <div>
                        <label className="block text-xs font-semibold text-ink">
                          Nomes dos acompanhantes (separados por vírgula)
                        </label>
                        <input
                          value={editCompanionsText}
                          onChange={(e) => setEditCompanionsText(e.target.value)}
                          placeholder="Ex.: João Silva, Pedro Silva"
                          className="field mt-1 py-2 text-sm"
                        />
                      </div>
                    )}

                    {editError && <p className="text-xs font-medium text-brick">{editError}</p>}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => saveEdit(r.id)}
                        className="btn-primary min-h-10 px-5 text-xs"
                      >
                        Salvar ajuste
                      </button>
                    </div>
                  </div>
                )}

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
