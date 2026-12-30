'use client';

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import type { InviteWithStatus, Settings } from '@/lib/repo';
import { maskWhatsapp } from '@/lib/rsvp';
import { fillMessage, whatsappHref, type MessageKind } from '@/lib/messages';
import {
  createInviteAction,
  createInvitesBulkAction,
  deleteInviteAction,
  markInviteSentAction,
  updateInvitePhoneAction,
  saveSettingsAction,
  updateInviteCompanionsAction,
  updateInviteLabelAction,
} from './actions';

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
          Pessoas extras permitidas (sem link individual)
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
          Vale só se alguém abrir o site geral sem o link individual (0 = individual).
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

      <hr className="my-5 border-dashed border-ink/15" />

      <h3 className="font-serif text-xl text-ink">Endereço de entrega dos presentes</h3>
      <p className="mt-0.5 text-xs text-ink/60">
        Para quem comprar um produto na loja. Fica visível na página da lista de presentes (/presentes), com botão
        de copiar, para quem tiver o link. Não aparece no convite.
      </p>
      <textarea
        id="deliveryAddress"
        name="deliveryAddress"
        defaultValue={settings.deliveryAddress}
        rows={4}
        maxLength={500}
        placeholder={'Nome do destinatário\nRua, número, complemento\nBairro — Cidade/UF\nCEP 00000-000'}
        className="field mt-3 py-2.5 text-sm"
      />
      {state?.error && <p className="field-error">{state.error}</p>}
      {state?.ok && <p className="mt-3 text-sm font-medium text-emerald-800">{state.ok}</p>}
      <button className="btn-primary mt-5 min-h-11 w-full px-5 text-sm" disabled={pending}>
        {pending ? 'Salvando...' : 'Salvar configurações'}
      </button>
    </form>
  );
}

type InviteFilter = 'all' | 'pending' | 'responded' | 'unsent';

export function InviteManager({
  invites,
  messages,
}: {
  invites: InviteWithStatus[];
  messages: Record<MessageKind, string>;
}) {
  const [state, action, pending] = useActionState(createInviteAction, undefined);
  const [bulkState, bulkAction, bulkPending] = useActionState(createInvitesBulkAction, undefined);
  const [bulkMode, setBulkMode] = useState(false);
  const [phoneEditing, setPhoneEditing] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [allowFamily, setAllowFamily] = useState(false);
  const [familySlots, setFamilySlots] = useState('2');
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [filter, setFilter] = useState<InviteFilter>('all');
  const [search, setSearch] = useState('');
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [mutPending, start] = useTransition();

  function startEditLabel(inv: InviteWithStatus) {
    setEditError(null);
    setEditingCode(inv.code);
    setEditLabel(inv.label);
  }

  function cancelEditLabel() {
    setEditError(null);
    setEditingCode(null);
    setEditLabel('');
  }

  function saveEditLabel(code: string) {
    setEditError(null);
    start(async () => {
      const res = await updateInviteLabelAction(code, editLabel);
      if (res.error) {
        setEditError(res.error);
      } else {
        setEditingCode(null);
      }
    });
  }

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
    return whatsappHref(inv.phone, fillMessage(messages.invite, { nome: inv.label, link: inviteUrl(inv.code) }));
  }

  function savePhone(code: string) {
    setPhoneError(null);
    start(async () => {
      const res = await updateInvitePhoneAction(code, phoneDraft);
      if (res.error) setPhoneError(res.error);
      else setPhoneEditing(null);
    });
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return invites.filter((inv) => {
      if (filter === 'pending' && inv.responded) return false;
      if (filter === 'responded' && !inv.responded) return false;
      if (filter === 'unsent' && (inv.inviteSentAt || inv.responded)) return false;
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
  const unsentCount = invites.filter((i) => !i.inviteSentAt && !i.responded).length;

  return (
    <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-serif text-2xl text-ink">Convites individuais &amp; famílias</h2>
          <p className="mt-1 text-sm text-ink/60">
            Escolha para cada convidado se o convite é <strong>individual</strong> ou se <strong>pode incluir cônjuge/crianças</strong> (e quantas pessoas). Você também pode alterar esse limite depois na lista abaixo!
          </p>
        </div>
        {invites.length > 0 && (
          <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink">
            {respondedCount} responderam · {pendingCount} pendentes
          </span>
        )}
      </div>

      <div className="mt-4 inline-flex rounded-full bg-ink/5 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setBulkMode(false)}
          className={`rounded-full px-3.5 py-1.5 ${!bulkMode ? 'bg-cream text-ink shadow-xs' : 'text-ink/60'}`}
        >
          Um por vez
        </button>
        <button
          type="button"
          onClick={() => setBulkMode(true)}
          className={`rounded-full px-3.5 py-1.5 ${bulkMode ? 'bg-cream text-ink shadow-xs' : 'text-ink/60'}`}
        >
          Colar vários de uma vez
        </button>
      </div>

      {bulkMode ? (
        <form action={bulkAction} className="mt-3 space-y-3 rounded-xl border border-ink/10 bg-cream/65 p-4">
          <input type="hidden" name="maxCompanions" value={allowFamily ? Math.max(1, Number(familySlots) || 1) : 0} />
          <label htmlFor="inv-bulk" className="field-label text-xs">
            Uma pessoa (ou família) por linha: nome e, se tiver, o WhatsApp
          </label>
          <textarea
            id="inv-bulk"
            name="bulk"
            rows={7}
            placeholder={'Tia Joana, (11) 91234-5678\nFamília Souza; 11 98765-4321\nLucas'}
            className="field py-2.5 font-mono text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-ink/70">
              <input
                type="checkbox"
                checked={allowFamily}
                onChange={(e) => setAllowFamily(e.target.checked)}
                className="h-4 w-4 accent-brick"
              />
              Todos podem levar até
              <input
                type="number"
                min={1}
                max={12}
                value={familySlots}
                onChange={(e) => setFamilySlots(e.target.value)}
                disabled={!allowFamily}
                className="field w-16 py-1 text-center text-sm"
              />
              pessoa(s) extra(s)
            </label>
            <button className="btn-primary min-h-10 px-5 text-sm" disabled={bulkPending}>
              {bulkPending ? 'Criando...' : 'Criar convites'}
            </button>
          </div>
          <p className="text-[0.7rem] text-ink/50">
            Nomes repetidos (que já existem) são pulados. Depois dá para ajustar cada convite na lista abaixo.
          </p>
          {bulkState?.error && <p className="field-error">{bulkState.error}</p>}
          {bulkState?.ok && <p className="text-sm font-medium text-emerald-800">{bulkState.ok}</p>}
        </form>
      ) : (
      <form ref={formRef} action={action} className="mt-3 space-y-3 rounded-xl border border-ink/10 bg-cream/65 p-4">
        <input type="hidden" name="maxCompanions" value={allowFamily ? Math.max(1, Number(familySlots) || 1) : 0} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="inv-label" className="field-label text-xs">
              Nome do convidado (como aparece no convite)
            </label>
            <input
              id="inv-label"
              name="label"
              required
              maxLength={80}
              placeholder="Ex.: Tia Lu / Lucas / Tio João"
              className="field py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="inv-phone" className="field-label text-xs">
              WhatsApp (opcional, para envio em 1 clique)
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
        </div>

        {/* Escolha clara: Individual vs Pode incluir outras pessoas */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-ink">Pode incluir outras pessoas?</span>
            <div className="inline-flex rounded-full bg-ink/8 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAllowFamily(false)}
                className={`rounded-full px-3.5 py-1.5 transition-colors ${
                  !allowFamily ? 'bg-[#fdf8f1] text-ink shadow-xs' : 'text-ink/60 hover:text-ink'
                }`}
              >
                Só a pessoa (individual)
              </button>
              <button
                type="button"
                onClick={() => setAllowFamily(true)}
                className={`rounded-full px-3.5 py-1.5 transition-colors ${
                  allowFamily ? 'bg-[#fdf8f1] text-brick shadow-xs' : 'text-ink/60 hover:text-ink'
                }`}
              >
                Sim (cônjuge / crianças)
              </button>
            </div>

            {allowFamily && (
              <div className="flex items-center gap-1.5">
                <label htmlFor="inv-slots" className="text-xs text-ink/70">
                  Até quantas extras:
                </label>
                <input
                  id="inv-slots"
                  type="number"
                  min={1}
                  max={12}
                  value={familySlots}
                  onChange={(e) => setFamilySlots(e.target.value)}
                  className="field w-18 py-1.5 text-center text-sm"
                />
              </div>
            )}
          </div>

          <button className="btn-primary min-h-10 px-5 text-sm" disabled={pending}>
            {pending ? 'Gerando...' : 'Gerar convite'}
          </button>
        </div>
      </form>
      )}

      {!bulkMode && state?.error && <p className="field-error">{state.error}</p>}
      {!bulkMode && state?.ok && <p className="mt-2 text-sm font-medium text-emerald-800">{state.ok}</p>}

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
                ['unsent', `Não enviados (${unsentCount})`],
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

          <ul className={`mt-4 divide-y divide-ink/8 ${mutPending ? 'opacity-60' : ''}`}>
            {filtered.map((inv) => (
              <li key={inv.code} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  {editingCode === inv.code ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveEditLabel(inv.code);
                      }}
                      className="mb-1.5 flex flex-wrap items-center gap-2"
                    >
                      <input
                        autoFocus
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') cancelEditLabel();
                        }}
                        maxLength={80}
                        aria-label="Novo nome do convite"
                        className="field max-w-xs py-1.5 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={mutPending}
                        className="rounded-full bg-brick px-3.5 py-1.5 text-xs font-semibold text-cream transition-colors hover:bg-wine disabled:opacity-50"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={cancelEditLabel}
                        disabled={mutPending}
                        className="rounded-full border border-ink/15 px-3 py-1.5 text-xs font-semibold text-ink/70 hover:border-ink/40 hover:text-ink"
                      >
                        Cancelar
                      </button>
                      {editError && (
                        <span className="w-full text-xs font-medium text-brick" role="alert">
                          {editError}
                        </span>
                      )}
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{inv.label}</span>
                      <button
                        type="button"
                        onClick={() => startEditLabel(inv)}
                        disabled={mutPending}
                        className="rounded-full border border-ink/15 bg-cream/65 px-2.5 py-0.5 text-xs font-medium text-ink/70 transition-colors hover:border-brick hover:text-brick"
                        title="Alterar nome deste convite sem mudar o link"
                      >
                        ✎ Editar nome
                      </button>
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
                      {inv.inviteSentAt ? (
                        <span
                          className="rounded-full bg-emerald-700/8 px-2.5 py-0.5 text-xs text-emerald-900"
                          title="Marcado como enviado pelo WhatsApp"
                        >
                          📨 enviado {new Date(inv.inviteSentAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                        </span>
                      ) : inv.responded ? null : (
                        <span className="rounded-full bg-ink/6 px-2.5 py-0.5 text-xs text-ink/55">convite não enviado</span>
                      )}
                      {inv.giftsCount > 0 && (
                        <span className="rounded-full bg-brick/12 px-2.5 py-0.5 text-xs font-semibold text-brick">
                          🎁 {inv.giftsCount} presente{inv.giftsCount > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Controle inline de quantas pessoas esse convidado pode incluir */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink/65">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-paper/80 px-2.5 py-0.5">
                      <button
                        type="button"
                        disabled={inv.maxCompanions <= 0 || mutPending}
                        onClick={() => start(() => updateInviteCompanionsAction(inv.code, Math.max(0, inv.maxCompanions - 1)))}
                        className="font-bold text-ink hover:text-brick disabled:opacity-30"
                        title="Diminuir pessoas extras permitidas"
                      >
                        −
                      </button>
                      <span className="font-medium text-ink">
                        {inv.maxCompanions === 0
                          ? 'Individual (0 extras)'
                          : `Pode incluir +${inv.maxCompanions} pessoa${inv.maxCompanions > 1 ? 's' : ''}`}
                      </span>
                      <button
                        type="button"
                        disabled={inv.maxCompanions >= 12 || mutPending}
                        onClick={() => start(() => updateInviteCompanionsAction(inv.code, Math.min(12, inv.maxCompanions + 1)))}
                        className="font-bold text-ink hover:text-brick disabled:opacity-30"
                        title="Aumentar pessoas extras permitidas"
                      >
                        +
                      </button>
                    </span>
                    <code className="text-ink/45">/c/{inv.code}</code>
                    {phoneEditing === inv.code ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          savePhone(inv.code);
                        }}
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        <input
                          autoFocus
                          type="tel"
                          value={phoneDraft}
                          onChange={(e) => setPhoneDraft(maskWhatsapp(e.target.value))}
                          onKeyDown={(e) => e.key === 'Escape' && setPhoneEditing(null)}
                          placeholder="(11) 91234-5678"
                          aria-label={`WhatsApp de ${inv.label}`}
                          className="field w-40 py-1 text-xs"
                        />
                        <button className="rounded-full bg-brick px-2.5 py-1 text-[0.7rem] font-semibold text-cream">salvar</button>
                        <button type="button" onClick={() => setPhoneEditing(null)} className="text-[0.7rem] underline">
                          cancelar
                        </button>
                        {phoneError && <span className="w-full text-[0.7rem] text-wine">{phoneError}</span>}
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setPhoneEditing(inv.code);
                          setPhoneDraft(inv.phone ? maskWhatsapp(inv.phone.replace(/^55/, '')) : '');
                          setPhoneError(null);
                        }}
                        className="underline decoration-ink/20 underline-offset-2 hover:text-brick"
                      >
                        {inv.phone ? `📱 ${maskWhatsapp(inv.phone.replace(/^55/, ''))}` : '+ adicionar WhatsApp'}
                      </button>
                    )}
                  </div>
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
                    onClick={() => {
                      if (!inv.inviteSentAt) setTimeout(() => start(() => markInviteSentAction(inv.code, 'invite', true)), 400);
                    }}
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
