'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import type { Invite, Settings } from '@/lib/repo';
import { createInviteAction, deleteInviteAction, saveSettingsAction } from './actions';

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  return (
    <form action={action} className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
      <h2 className="font-serif text-2xl text-ink">Configurações</h2>
      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3">
        <span>
          <span className="block font-semibold text-ink">Confirmações abertas</span>
          <span className="block text-sm text-ink/55">Desligue para encerrar o RSVP.</span>
        </span>
        <input type="checkbox" name="rsvpOpen" defaultChecked={settings.rsvpOpen} className="h-5 w-5 accent-brick" />
      </label>
      <label htmlFor="defmax" className="field-label mt-5">Acompanhantes permitidos (padrão)</label>
      <input id="defmax" name="defaultMaxCompanions" type="number" min={0} max={12} defaultValue={settings.defaultMaxCompanions} className="field max-w-28" />
      <p className="mt-1.5 text-xs text-ink/55">Vale para quem abre o site sem link personalizado. Use 0 para convites individuais.</p>
      {state?.error && <p className="field-error">{state.error}</p>}
      {state?.ok && <p className="mt-2 text-sm font-medium text-emerald-800">{state.ok}</p>}
      <button className="btn-primary mt-5 min-h-11 px-5 text-sm" disabled={pending}>Salvar</button>
    </form>
  );
}

export function InviteManager({ invites }: { invites: (Invite & { responded: boolean })[] }) {
  const [state, action, pending] = useActionState(createInviteAction, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [delPending, start] = useTransition();

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  async function copy(code: string) {
    const url = `${origin}/?convite=${code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      prompt('Copie o link:', url);
    }
    setCopied(code);
    setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
      <h2 className="font-serif text-2xl text-ink">Links de convite personalizados</h2>
      <p className="mt-1 text-sm text-ink/60">Crie um link por pessoa ou família com o número exato de acompanhantes permitidos e mande pelo WhatsApp.</p>

      <form ref={formRef} action={action} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="inv-label" className="field-label">Para quem?</label>
          <input id="inv-label" name="label" required maxLength={80} placeholder="Ex.: Tia Lu e família" className="field" />
        </div>
        <div>
          <label htmlFor="inv-max" className="field-label">Acompanhantes</label>
          <input id="inv-max" name="maxCompanions" type="number" min={0} max={12} defaultValue={1} className="field w-28" />
        </div>
        <button className="btn-primary min-h-[3.25rem] px-5 text-sm" disabled={pending}>Criar link</button>
      </form>
      {state?.error && <p className="field-error">{state.error}</p>}
      {state?.ok && <p className="mt-2 text-sm font-medium text-emerald-800">{state.ok}</p>}

      {invites.length > 0 && (
        <ul className={`mt-5 divide-y divide-ink/8 ${delPending ? 'opacity-60' : ''}`}>
          {invites.map((inv) => (
            <li key={inv.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold text-ink">
                  {inv.label} {inv.responded && <span className="ml-1 text-xs font-bold text-emerald-800">✓ respondeu</span>}
                </p>
                <p className="text-xs text-ink/55">
                  até {inv.maxCompanions} acompanhante{inv.maxCompanions !== 1 ? 's' : ''} · <code>?convite={inv.code}</code>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => copy(inv.code)} className="rounded-full border border-ink/15 px-3.5 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-brick hover:text-brick">
                  {copied === inv.code ? 'Copiado!' : 'Copiar link'}
                </button>
                <button
                  onClick={() => confirm(`Excluir o convite de ${inv.label}?`) && start(() => deleteInviteAction(inv.code))}
                  className="rounded-full px-2 py-1.5 text-sm text-ink/40 hover:text-brick"
                  aria-label={`Excluir convite de ${inv.label}`}
                >
                  ✕
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

