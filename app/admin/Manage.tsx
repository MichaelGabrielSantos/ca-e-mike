'use client';

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import type { InviteWithStatus, Settings } from '@/lib/repo';
import { maskWhatsapp } from '@/lib/rsvp';
import { createInviteAction, deleteInviteAction, saveSettingsAction } from './actions';

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState(saveSettingsAction, undefined);
  return (
    <form action={action} className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
      <h2 className="font-serif text-2xl text-ink">Configurações &amp; Pix</h2>

      <label className="mt-4 flex cursor-pointer items-center justify-between gap-3">
        <span>
          <span className="block font-semibold text-ink">Confirmações abertas</span>
          <span className="block text-sm text-ink/55">Desligue quando quiser encerrar o RSVP.</span>
        </span>
        <input type="checkbox" name="rsvpOpen" defaultChecked={settings.rsvpOpen} className="h-5 w-5 accent-brick" />
      </label>

      <div className="mt-5">
        <label htmlFor="defmax" className="field-label">
          Acompanhantes (sem link individual)
        </label>
        <input
          id="defmax"
          name="defaultMaxCompanions"
          type="number"
          min={0}
          max={12}
          defaultValue={settings.defaultMaxCompanions}
          className="field max-w-28"
        />
        <p className="mt-1 text-xs text-ink/55">
          Vale caso alguém abra o site sem link individual (0 = convite individual).
        </p>
      </div>

      <hr className="my-5 border-dashed border-ink/15" />

      <h3 className="font-serif text-xl text-ink">Dados do Pix (Lista de Presentes)</h3>
      <p className="mt-0.5 text-xs text-ink/60">
        Usado para gerar automaticamente o Pix Copia e Cola nas cotas e no Pix simbólico.
      </p>

      <div className="mt-3 space-y-3">
        <div>
          <label htmlFor="pixKey" className="field-label text-xs">
            Chave Pix (CPF, e-mail, celular ou chave aleatória)
          </label>
          <input
            id="pixKey"
            name="pixKey"
            defaultValue={settings.pixKey}
            placeholder="Ex.: email@exemplo.com ou 00000000000"
            className="field py-2.5 text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="pixName" className="field-label text-xs">
              Nome do recebedor
            </label>
            <input
              id="pixName"
              name="pixReceiverName"
              defaultValue={settings.pixReceiverName}
              maxLength={25}
              className="field py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pixCity" className="field-label text-xs">
              Cidade (sem acento)
            </label>
            <input
              id="pixCity"
              name="pixCity"
              defaultValue={settings.pixCity}
              maxLength={15}
              className="field py-2.5 text-sm"
            />
          </div>
        </div>
      </div>

      {state?.error && <p className="field-error">{state.error}</p>}
      {state?.ok && <p className="mt-3 text-sm font-medium text-emerald-800">{state.ok}</p>}
      <button className="btn-primary mt-5 min-h-11 w-full px-5 text-sm" disabled={pending}>
        {pending ? 'Salvando...' : 'Salvar configurações'}
      </button>
    </form>
  );
}

type InviteFilter = 'all' | 'pending' | 'responded';

export function InviteManager({ invites }: { invites: InviteWithStatus[] }) {
  const [state, action, pending] = useActionState(createInviteAction, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [filter, setFilter] = useState<InviteFilter>('all');
  const [search, setSearch] = useState('');
  const [delPending, start] = useTransition();

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      setPhoneInput('');
    }
  }, [state]);

  function inviteUrl(code: string) {
    return `${origin}/c/${code}`;
  }

  async function copy(code: string) {
    const url = inviteUrl(code);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copie o link:', url);
    }
    setCopied(code);
    setTimeout(() => setCopied(null), 1800);
  }

  function whatsappShareHref(inv: InviteWithStatus) {
    const url = inviteUrl(inv.code);
    const msg = `Oi, ${inv.label}! 💌 Preparamos nosso site e convite de casamento com muito carinho pra você. Acesse pelo seu link especial:\n${url}`;
    const target = inv.phone ? `https://wa.me/${inv.phone}` : 'https://wa.me/';
    return `${target}?text=${encodeURIComponent(msg)}`;
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return invites.filter((inv) => {
      if (filter === 'pending' && inv.responded) return false;
      if (filter === 'responded' && !inv.responded) return false;
      if (!term) return true;
      return (
        inv.label.toLowerCase().includes(term) ||
        inv.code.includes(term) ||
        (inv.rsvpName ?? '').toLowerCase().includes(term)
      );
    });
  }, [invites, filter, search]);

  const respondedCount = invites.filter((i) => i.responded).length;
  const pendingCount = invites.length - respondedCount;

  return (
    <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-serif text-2xl text-ink">Convites individuais personalizados</h2>
          <p className="mt-1 text-sm text-ink/60">
            Gere um convite para cada convidado/família. O site exibe o nome da pessoa no convite e mostra aqui quem já respondeu!
          </p>
        </div>
        {invites.length > 0 && (
          <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">
            {respondedCount} responderam · {pendingCount} pendentes
          </span>
        )}
      </div>

      <form ref={formRef} action={action} className="mt-4 grid gap-3 sm:grid-cols-[1.4fr_1fr_7.5rem_auto] sm:items-end">
        <div>
          <label htmlFor="inv-label" className="field-label text-xs">
            Nome no convite
          </label>
          <input
            id="inv-label"
            name="label"
            required
            maxLength={80}
            placeholder="Ex.: Tia Lu / Lucas / Pedro e Ana"
            className="field py-2.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor="inv-phone" className="field-label text-xs">
            WhatsApp (opcional)
          </label>
          <input
            id="inv-phone"
            name="phone"
            type="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(maskWhatsapp(e.target.value))}
            placeholder="(11) 91234-5678"
            className="field py-2.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor="inv-max" className="field-label text-xs">
            Acompanhantes
          </label>
          <input
            id="inv-max"
            name="maxCompanions"
            type="number"
            min={0}
            max={12}
            defaultValue={0}
            className="field py-2.5 text-sm"
          />
        </div>
        <button className="btn-primary min-h-[2.85rem] px-5 text-sm" disabled={pending}>
          {pending ? 'Gerando...' : 'Gerar convite'}
        </button>
      </form>
      <p className="mt-1.5 text-xs text-ink/50">
        Dica: <strong>0 acompanhantes</strong> = convite individual (só a pessoa). <strong>1+</strong> = quantas pessoas extras ela pode levar além dela.
      </p>
      {state?.error && <p className="field-error">{state.error}</p>}
      {state?.ok && <p className="mt-2 text-sm font-medium text-emerald-800">{state.ok}</p>}

      {invites.length > 0 && (
        <div className="mt-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar convidado..."
              className="field py-2 text-sm sm:max-w-xs"
            />
            <div className="flex gap-1 self-start rounded-full bg-ink/5 p-1 text-xs font-semibold">
              {([
                ['all', `Todos (${invites.length})`],
                ['pending', `Faltam (${pendingCount})`],
                ['responded', `Responderam (${respondedCount})`],
              ] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`rounded-full px-3 py-1.5 transition-colors ${
                    filter === k ? 'bg-cream text-ink shadow-xs' : 'text-ink/55 hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <ul className={`mt-4 divide-y divide-ink/8 ${delPending ? 'opacity-60' : ''}`}>
            {filtered.map((inv) => (
              <li key={inv.code} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{inv.label}</span>
                    {!inv.responded ? (
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                        ⏳ aguardando resposta
                      </span>
                    ) : inv.attending ? (
                      <span className="rounded-full bg-emerald-700/12 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                        ✓ vai ({inv.confirmedAdults} adulto{inv.confirmedAdults > 1 ? 's' : ''}
                        {inv.confirmedChildren > 0
                          ? ` + ${inv.confirmedChildren} criança${inv.confirmedChildren > 1 ? 's' : ''}`
                          : ''}
                        )
                      </span>
                    ) : (
                      <span className="rounded-full bg-ink/10 px-2.5 py-0.5 text-xs font-semibold text-ink/65">
                        ✗ não poderá ir
                      </span>
                    )}
                    {inv.giftsCount > 0 && (
                      <span className="rounded-full bg-brick/12 px-2.5 py-0.5 text-xs font-semibold text-brick">
                        🎁 {inv.giftsCount} presente{inv.giftsCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink/55">
                    {inv.maxCompanions === 0
                      ? 'convite individual'
                      : `até ${inv.maxCompanions} acompanhante${inv.maxCompanions > 1 ? 's' : ''}`}{' '}
                    · <code>/c/{inv.code}</code>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copy(inv.code)}
                    className="rounded-full border border-ink/15 px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-brick hover:text-brick"
                  >
                    {copied === inv.code ? 'Link copiado! ✓' : 'Copiar link'}
                  </button>
                  <a
                    href={whatsappShareHref(inv)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-cream transition-opacity hover:opacity-90"
                  >
                    WhatsApp ↗
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      window.confirm(`Excluir o convite de ${inv.label}?`) && start(() => deleteInviteAction(inv.code))
                    }
                    className="rounded-full px-2 py-1.5 text-sm text-ink/40 hover:text-brick"
                    aria-label={`Excluir convite de ${inv.label}`}
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
