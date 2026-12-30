'use client';

import { useActionState, useEffect, useMemo, useState, useTransition } from 'react';
import type { InviteWithStatus } from '@/lib/repo';
import { DEFAULT_MESSAGES, MESSAGE_LABELS, fillMessage, genericMessage, whatsappHref, type MessageKind } from '@/lib/messages';
import { maskWhatsapp } from '@/lib/rsvp';
import { markInviteSentAction, saveMessagesAction, updateInvitePhoneAction } from './actions';

const CAMPAIGNS: { id: MessageKind; icon: string; title: string; who: string }[] = [
  { id: 'invite', icon: '💌', title: 'Convite', who: 'quem ainda não recebeu o convite' },
  { id: 'reminder', icon: '⏰', title: 'Lembrete', who: 'quem recebeu e ainda não confirmou' },
  { id: 'gifts', icon: '🎁', title: 'Lista de presentes', who: 'só quem pedir' },
];

function sentAt(inv: InviteWithStatus, kind: MessageKind): string | null {
  return kind === 'invite' ? inv.inviteSentAt : kind === 'reminder' ? inv.reminderSentAt : inv.giftsSentAt;
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function SendCenter({
  invites,
  messages,
}: {
  invites: InviteWithStatus[];
  /** Texto efetivo de cada modelo (editado ou padrão) */
  messages: Record<MessageKind, string>;
}) {
  const [campaign, setCampaign] = useState<MessageKind>('invite');
  const [origin, setOrigin] = useState('');
  const [showTemplates, setShowTemplates] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);

  const linkFor = (inv: InviteWithStatus, kind: MessageKind) =>
    kind === 'gifts' ? `${origin}/presentes?convite=${inv.code}` : `${origin}/c/${inv.code}`;
  const messageFor = (inv: InviteWithStatus, kind: MessageKind) =>
    fillMessage(messages[kind], { nome: inv.label, link: linkFor(inv, kind) });

  const counts = {
    // quem já respondeu recebeu o link, mesmo sem ter sido marcado (convites antigos)
    invite: invites.filter((i) => !i.inviteSentAt && !i.responded).length,
    reminder: invites.filter((i) => i.inviteSentAt && !i.responded && !i.reminderSentAt).length,
    gifts: invites.filter((i) => i.giftsSentAt).length,
  };

  return (
    <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-serif text-2xl text-ink">Central de envios (WhatsApp)</h2>
          <p className="mt-1 text-sm text-ink/60">
            Uma fila com quem falta. Toque em <strong>Enviar no WhatsApp</strong>, mande a mensagem e volte: o próximo já
            estará aqui, e ninguém fica esquecido.
          </p>
        </div>
        <button type="button" onClick={() => setShowWhy((v) => !v)} className="text-xs font-semibold text-brick underline underline-offset-4">
          Por que não envia tudo de uma vez?
        </button>
      </div>

      {showWhy && (
        <div className="mt-3 rounded-xl bg-cream/80 p-4 text-xs leading-relaxed text-ink/75 ring-1 ring-ink/8">
          <p>
            O WhatsApp não permite que um site mande mensagens sozinho pelo número pessoal de vocês. Os caminhos que fazem isso
            têm custo ou risco:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>
              <strong>API oficial do WhatsApp (Meta):</strong> exige conta empresarial verificada, número exclusivo, modelos de
              mensagem aprovados e cobra por mensagem. Para um casamento, dá mais trabalho do que economiza.
            </li>
            <li>
              <strong>Robôs não oficiais</strong> (que “clicam” no WhatsApp Web): violam os termos e podem fazer o número ser
              banido. Não recomendo.
            </li>
          </ul>
          <p className="mt-2">
            A fila abaixo deixa o envio em ~10 segundos por pessoa, com a mensagem pronta e personalizada. Para a lista de
            presentes, que é igual para todos, dá para usar uma <strong>lista de transmissão</strong> do WhatsApp com a mensagem
            geral (lá no fim); ela só chega para quem tem o número de vocês salvo.
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-3" role="tablist">
        {CAMPAIGNS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={campaign === c.id}
            onClick={() => setCampaign(c.id)}
            className={`rounded-xl px-3.5 py-3 text-left ring-1 transition ${
              campaign === c.id ? 'bg-paper ring-2 ring-brick' : 'bg-cream/60 ring-ink/10 hover:ring-ink/25'
            }`}
          >
            <span className="flex items-center justify-between gap-2 text-sm font-semibold text-ink">
              <span>
                {c.icon} {c.title}
              </span>
              <span className="rounded-full bg-ink/8 px-2 py-0.5 text-[0.7rem] tabular-nums">
                {c.id === 'gifts' ? `${counts.gifts} enviados` : `${counts[c.id]} na fila`}
              </span>
            </span>
            <span className="mt-0.5 block text-xs text-ink/55">Para {c.who}</span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {campaign === 'gifts' ? (
          <GiftsSender invites={invites} messageFor={(inv) => messageFor(inv, 'gifts')} />
        ) : (
          <QueueSender
            key={campaign}
            kind={campaign}
            invites={invites}
            messageFor={(inv) => messageFor(inv, campaign)}
          />
        )}
      </div>

      {campaign === 'gifts' && (
        <BroadcastBox text={genericMessage(messages.gifts, `${origin}/presentes`)} />
      )}

      <div className="mt-6 border-t border-dashed border-ink/15 pt-4">
        <button
          type="button"
          onClick={() => setShowTemplates((v) => !v)}
          className="text-sm font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:text-brick"
        >
          {showTemplates ? 'Fechar mensagens' : '✎ Editar textos das mensagens'}
        </button>
        {showTemplates && <TemplatesForm messages={messages} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fila (convite e lembrete)                                           */
/* ------------------------------------------------------------------ */

function QueueSender({
  kind,
  invites,
  messageFor,
}: {
  kind: 'invite' | 'reminder';
  invites: InviteWithStatus[];
  messageFor: (inv: InviteWithStatus) => string;
}) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string[]>([]); // enviados nesta sessão (antes do servidor atualizar)
  const [skipped, setSkipped] = useState<string[]>([]);
  const [lastSent, setLastSent] = useState<InviteWithStatus | null>(null);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const queue = useMemo(() => {
    const base = invites
      .filter((i) =>
        kind === 'invite' ? !i.inviteSentAt && !i.responded : Boolean(i.inviteSentAt) && !i.responded && !i.reminderSentAt,
      )
      .filter((i) => !done.includes(i.code))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    // pulados vão para o fim da fila
    return [...base.filter((i) => !skipped.includes(i.code)), ...base.filter((i) => skipped.includes(i.code))];
  }, [invites, kind, done, skipped]);

  const notInvitedYet = kind === 'reminder' ? invites.filter((i) => !i.inviteSentAt && !i.responded).length : 0;
  const current = queue[0] ?? null;

  useEffect(() => {
    setPhoneDraft('');
    setPhoneError(null);
  }, [current?.code]);

  function markSent(inv: InviteWithStatus) {
    setDone((d) => [...d, inv.code]);
    setSkipped((s) => s.filter((c) => c !== inv.code));
    setLastSent(inv);
    start(() => markInviteSentAction(inv.code, kind, true));
  }

  function undo() {
    if (!lastSent) return;
    const inv = lastSent;
    setDone((d) => d.filter((c) => c !== inv.code));
    setLastSent(null);
    start(() => markInviteSentAction(inv.code, kind, false));
  }

  function savePhone(inv: InviteWithStatus) {
    setPhoneError(null);
    start(async () => {
      const res = await updateInvitePhoneAction(inv.code, phoneDraft);
      if (res.error) setPhoneError(res.error);
    });
  }

  return (
    <div>
      {lastSent && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-950 ring-1 ring-emerald-800/15">
          <span>
            ✓ Marcado como enviado para <strong>{lastSent.label}</strong>
          </span>
          <button type="button" onClick={undo} className="text-xs font-semibold underline">
            desfazer (não enviei)
          </button>
        </div>
      )}

      {kind === 'reminder' && notInvitedYet > 0 && (
        <p className="mb-3 rounded-xl bg-amber-50 px-4 py-2.5 text-xs text-amber-950 ring-1 ring-amber-800/15">
          {notInvitedYet} pessoa(s) ainda não receberam nem o convite: elas estão na aba <strong>Convite</strong>.
        </p>
      )}

      {!current ? (
        <div className="rounded-2xl border border-dashed border-ink/15 py-10 text-center">
          <p className="font-hand text-3xl text-brick">tudo enviado!</p>
          <p className="mt-1 text-sm text-ink/55">
            {kind === 'invite'
              ? 'Todo mundo da lista já recebeu o convite. Novos convites aparecem aqui.'
              : 'Ninguém pendente para lembrar agora.'}
          </p>
        </div>
      ) : (
        <div className={`rounded-2xl bg-cream/70 p-4 ring-1 ring-ink/10 sm:p-5 ${pending ? 'opacity-80' : ''}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-semibold tracking-wide text-ink/50 uppercase">
              Próximo · {queue.length} na fila
            </p>
            {skipped.includes(current.code) && <span className="text-xs text-ink/45">(pulado antes)</span>}
          </div>
          <p className="mt-1 font-serif text-3xl leading-tight text-ink">{current.label}</p>
          <p className="mt-0.5 text-sm text-ink/60">
            {current.phone ? `WhatsApp: ${maskWhatsapp(current.phone.replace(/^55/, ''))}` : 'Sem WhatsApp cadastrado'}
            {current.maxCompanions > 0 ? ` · pode levar +${current.maxCompanions}` : ' · individual'}
          </p>

          {!current.phone && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                savePhone(current);
              }}
              className="mt-3 flex flex-wrap items-center gap-2"
            >
              <input
                value={phoneDraft}
                onChange={(e) => setPhoneDraft(maskWhatsapp(e.target.value))}
                type="tel"
                placeholder="(11) 91234-5678"
                aria-label={`WhatsApp de ${current.label}`}
                className="field max-w-48 py-2 text-sm"
              />
              <button className="rounded-full border border-ink/20 px-3.5 py-2 text-xs font-semibold text-ink hover:border-brick hover:text-brick">
                Salvar número
              </button>
              {phoneError && <span className="w-full text-xs text-wine">{phoneError}</span>}
            </form>
          )}

          <pre className="mt-4 max-h-56 overflow-auto rounded-xl bg-white/80 p-3.5 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink/85 ring-1 ring-ink/8">
            {messageFor(current)}
          </pre>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <a
              href={whatsappHref(current.phone, messageFor(current))}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                // adia: se a tela trocar de pessoa antes do navegador seguir o link, o WhatsApp abriria para a pessoa errada
                const inv = current;
                setTimeout(() => markSent(inv), 400);
              }}
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-emerald-800 px-6 text-sm font-semibold text-cream hover:opacity-90"
            >
              {current.phone ? 'Enviar no WhatsApp ↗' : 'Abrir WhatsApp e escolher o contato ↗'}
            </a>
            <button
              type="button"
              onClick={() => setSkipped((s) => [...s.filter((c) => c !== current.code), current.code])}
              disabled={queue.length < 2}
              className="rounded-full border border-ink/15 px-4 py-2.5 text-xs font-semibold text-ink/70 hover:border-ink/40 disabled:opacity-40"
            >
              Pular por enquanto
            </button>
            <button
              type="button"
              onClick={() => markSent(current)}
              className="rounded-full px-3 py-2.5 text-xs font-semibold text-ink/55 underline hover:text-brick"
            >
              Já enviei por fora
            </button>
          </div>
          <p className="mt-2 text-[0.7rem] text-ink/45">
            Ao tocar em Enviar, marcamos como enviado e passamos para o próximo. Se não chegou a mandar, use “desfazer”.
          </p>
        </div>
      )}

      {queue.length > 1 && (
        <details className="mt-3 text-xs text-ink/60">
          <summary className="cursor-pointer font-semibold">Ver a fila inteira ({queue.length})</summary>
          <ol className="mt-2 list-decimal space-y-0.5 pl-5">
            {queue.map((i) => (
              <li key={i.code}>
                {i.label}
                {!i.phone && <span className="text-amber-800"> · sem número</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lista de presentes (envio só para quem pedir)                       */
/* ------------------------------------------------------------------ */

function GiftsSender({ invites, messageFor }: { invites: InviteWithStatus[]; messageFor: (inv: InviteWithStatus) => string }) {
  const [search, setSearch] = useState('');
  const [pending, start] = useTransition();
  const [justSent, setJustSent] = useState<string[]>([]);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return invites
      .filter((i) => !term || i.label.toLowerCase().includes(term) || (i.rsvpName ?? '').toLowerCase().includes(term))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  }, [invites, search]);

  return (
    <div>
      <p className="text-sm text-ink/65">
        Alguém pediu a lista? Procure o nome e envie. O link já vai com o nome da pessoa (ela não precisa digitar nada).
      </p>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar convidado…"
        className="field mt-3 py-2 text-sm sm:max-w-xs"
      />
      <ul className={`mt-3 max-h-96 divide-y divide-ink/8 overflow-auto rounded-xl bg-cream/50 px-3 ring-1 ring-ink/8 ${pending ? 'opacity-70' : ''}`}>
        {list.length === 0 && <li className="py-6 text-center text-sm text-ink/50">Ninguém encontrado.</li>}
        {list.map((inv) => {
          const sent = justSent.includes(inv.code) ? new Date().toISOString() : inv.giftsSentAt;
          return (
            <li key={inv.code} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span className="min-w-0">
                <span className="font-semibold text-ink">{inv.label}</span>
                <span className="block text-[0.7rem] text-ink/50">
                  {sent ? `lista enviada em ${shortDate(sent)}` : 'lista não enviada'}
                  {!inv.phone && ' · sem número'}
                  {inv.giftsCount > 0 && ` · 🎁 ${inv.giftsCount} registro(s)`}
                </span>
              </span>
              <span className="flex items-center gap-1.5">
                {sent && (
                  <button
                    type="button"
                    onClick={() => {
                      setJustSent((s) => s.filter((c) => c !== inv.code));
                      start(() => markInviteSentAction(inv.code, 'gifts', false));
                    }}
                    className="text-[0.7rem] text-ink/45 underline"
                  >
                    desmarcar
                  </button>
                )}
                <a
                  href={whatsappHref(inv.phone, messageFor(inv))}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setTimeout(() => {
                      setJustSent((s) => [...s, inv.code]);
                      start(() => markInviteSentAction(inv.code, 'gifts', true));
                    }, 400);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    sent ? 'border border-emerald-800/30 text-emerald-900' : 'bg-emerald-800 text-cream'
                  }`}
                >
                  {sent ? 'Enviar de novo ↗' : 'Enviar lista ↗'}
                </a>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function BroadcastBox({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-5 rounded-xl bg-cream/70 p-4 ring-1 ring-ink/8">
      <p className="text-sm font-semibold text-ink">Mensagem geral (para lista de transmissão ou status)</p>
      <p className="mt-0.5 text-xs text-ink/55">
        Sem o nome da pessoa, com o link geral da lista. Quem abrir digita o nome na hora de escolher.
      </p>
      <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-white/80 p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-ink/80">
        {text}
      </pre>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
          className="rounded-full border border-ink/20 px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-brick hover:text-brick"
        >
          {copied ? 'Copiado ✓' : 'Copiar mensagem'}
        </button>
        <a
          href={whatsappHref(null, text)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-cream"
        >
          Abrir no WhatsApp ↗
        </a>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modelos                                                             */
/* ------------------------------------------------------------------ */

function TemplatesForm({ messages }: { messages: Record<MessageKind, string> }) {
  const [state, action, pending] = useActionState(saveMessagesAction, undefined);
  const [drafts, setDrafts] = useState(messages);
  const kinds: MessageKind[] = ['invite', 'reminder', 'gifts'];
  return (
    <form action={action} className="mt-4 space-y-4">
      <p className="text-xs text-ink/60">
        Use <code className="font-mono">{'{nome}'}</code> para o nome do convite e{' '}
        <code className="font-mono">{'{link}'}</code> para o link pessoal (obrigatório).
      </p>
      {kinds.map((k) => (
        <div key={k}>
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor={`msg-${k}`} className="field-label text-xs">
              {MESSAGE_LABELS[k]}
            </label>
            {drafts[k] !== DEFAULT_MESSAGES[k] && (
              <button
                type="button"
                onClick={() => setDrafts((d) => ({ ...d, [k]: DEFAULT_MESSAGES[k] }))}
                className="text-[0.7rem] text-ink/50 underline hover:text-brick"
              >
                voltar ao texto padrão
              </button>
            )}
          </div>
          <textarea
            id={`msg-${k}`}
            name={`msg_${k}`}
            rows={6}
            maxLength={1500}
            value={drafts[k]}
            onChange={(e) => setDrafts((d) => ({ ...d, [k]: e.target.value }))}
            className="field py-2.5 text-sm leading-relaxed"
          />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary min-h-11 px-6 text-sm" disabled={pending}>
          {pending ? 'Salvando…' : 'Salvar mensagens'}
        </button>
        {state?.error && <p className="field-error">{state.error}</p>}
        {state?.ok && <p className="text-sm font-medium text-emerald-800">{state.ok}</p>}
      </div>
    </form>
  );
}
