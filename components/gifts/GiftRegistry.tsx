'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { CLAIM_TOKENS_KEY, safeLocal, useGuest, type PublicPixInfo } from '@/components/guest/GuestContext';
import { buildPixCopyPaste } from '@/lib/pix';
import { formatBRL } from '@/lib/rsvp';

interface StoreLink {
  label: string;
  url: string;
}

interface PublicGift {
  id: number;
  title: string;
  description: string | null;
  kind: 'quota' | 'product' | 'hybrid';
  priceCents: number;
  totalSlots: number;
  claimedSlots: number;
  availableSlots: number;
  productUrl: string | null;
  storeLinks: StoreLink[];
  fullAvailable: boolean;
  imageUrl: string | null;
  emoji: string | null;
}

interface OwnClaim {
  claimToken: string;
  giftId: number | null;
  giftTitle: string;
  quantity: number;
  amountCents: number;
  createdAt: string;
  mode: 'quota' | 'full' | null;
  needsAddress: boolean;
  status: 'confirmed' | 'pending' | 'expired';
  expiresAt: string | null;
}

const HOLD_HOURS = 48; // = HOLD_HOURS em lib/repo.ts

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function readStoredClaimTokens(): string[] {
  const raw = safeLocal.get(CLAIM_TOKENS_KEY);
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function addStoredClaimToken(token: string) {
  const next = Array.from(new Set([token, ...readStoredClaimTokens()])).slice(0, 30);
  safeLocal.set(CLAIM_TOKENS_KEY, next.join(','));
}

function removeStoredClaimToken(token: string) {
  const next = readStoredClaimTokens().filter((t) => t !== token);
  if (next.length) safeLocal.set(CLAIM_TOKENS_KEY, next.join(','));
  else safeLocal.remove(CLAIM_TOKENS_KEY);
}

function formatCents(cents: number): string {
  const reais = cents / 100;
  if (Number.isInteger(reais)) return formatBRL(reais);
  return reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function GiftRegistry({
  buttonLabel,
  emptyText,
  externalListUrl,
  startOpen = false,
}: {
  buttonLabel: string;
  emptyText: string;
  externalListUrl: string | null;
  /** Página dedicada (/presentes): a lista já abre expandida, sem o botão de mostrar/ocultar. */
  startOpen?: boolean;
}) {
  const { invite, editToken, guestDisplayName, pix: contextPix } = useGuest();

  const [open, setOpen] = useState(startOpen);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [gifts, setGifts] = useState<PublicGift[]>([]);
  const [pix, setPix] = useState<PublicPixInfo | null>(contextPix);
  const [myClaims, setMyClaims] = useState<OwnClaim[]>([]);
  const [deliveryAddress, setDeliveryAddress] = useState<string | null>(null);
  /** Presente híbrido aberto: ajudar com cotas ou comprar inteiro */
  const [hybridMode, setHybridMode] = useState<'quota' | 'full'>('quota');
  /** Mostra endereço e instruções em destaque logo após reservar algo para comprar na loja */
  const [justReserved, setJustReserved] = useState<{ title: string; token: string; expiresAt: string | null } | null>(null);
  const justReservedTitle = justReserved?.title ?? null;

  const [activeId, setActiveId] = useState<number | 'symbolic' | null>(null);
  const [qty, setQty] = useState(1);
  const [manualName, setManualName] = useState('');
  const [symbolicValue, setSymbolicValue] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const panelId = useId();

  useEffect(() => {
    if (contextPix) setPix(contextPix);
  }, [contextPix]);

  // Link de confirmação (/presentes?reserva=TOKEN): recupera a reserva em outro aparelho
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('reserva')?.trim() ?? '';
    if (token.length >= 20 && token.length <= 64) addStoredClaimToken(token);
  }, []);

  useEffect(() => {
    if (guestDisplayName && !manualName) {
      setManualName(guestDisplayName);
    }
  }, [guestDisplayName, manualName]);

  const fetchGifts = useCallback(async () => {
    setLoading(true);
    try {
      const code = invite?.code ?? '';
      const tokens = readStoredClaimTokens().join(',');
      const res = await fetch(`/api/gifts${code ? `?convite=${encodeURIComponent(code)}` : ''}`, {
        headers: tokens ? { 'x-claim-tokens': tokens } : undefined,
      });
      if (res.ok) {
        const data = await res.json();
        setGifts(data.gifts ?? []);
        if (data.pix) setPix(data.pix);
        setMyClaims(data.myClaims ?? []);
        // não apaga o endereço recebido logo após reservar (o GET pode ainda não ver a reserva neste aparelho)
        setDeliveryAddress((prev) => data.deliveryAddress ?? prev);
        setLoadError(false);
      } else {
        setLoadError(true);
      }
    } catch {
      setLoadError(true); /* mantém a lista anterior, se houver */
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [invite?.code]);

  useEffect(() => {
    if (open) {
      fetchGifts();
    }
  }, [open, fetchGifts]);

  async function copyText(text: string, tag: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('Copie abaixo:', text);
    }
    setCopiedLabel(tag);
    setTimeout(() => setCopiedLabel(null), 2200);
  }

  function openClaimDrawer(target: number | 'symbolic') {
    setFeedback(null);
    if (activeId === target) {
      setActiveId(null);
      return;
    }
    setActiveId(target);
    setJustReserved(null);
    const g = typeof target === 'number' ? gifts.find((x) => x.id === target) : null;
    setHybridMode('full');
    setQty(1);
    setSymbolicValue('');
    setNote('');
  }

  async function submitClaim(gift: PublicGift | null, mode?: 'quota' | 'full') {
    setFeedback(null);
    const chosenName = (guestDisplayName || manualName).trim();
    if (chosenName.length < 2) {
      setFeedback({ type: 'err', text: 'Informe seu nome para podermos agradecer depois.' });
      return;
    }

    setSubmitting(true);
    try {
      const parsedSymbolic = symbolicValue ? Number(symbolicValue.replace(',', '.')) : 0;
      const res = await fetch('/api/gifts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          giftId: gift ? gift.id : null,
          quantity: gift && gift.kind !== 'product' && mode !== 'full' ? qty : 1,
          mode: gift?.kind === 'hybrid' ? mode : undefined,
          symbolicAmountReais: gift === null && Number.isFinite(parsedSymbolic) ? parsedSymbolic : undefined,
          note: note.trim() || undefined,
          inviteCode: invite?.code,
          editToken: editToken ?? undefined,
          guestName: chosenName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error ?? 'Não foi possível registrar agora.' });
        await fetchGifts();
        return;
      }
      if (data.claimToken) addStoredClaimToken(data.claimToken);
      setActiveId(null);
      setNote('');
      setSymbolicValue('');
      if (data.needsAddress && gift) {
        setDeliveryAddress(data.deliveryAddress ?? null);
        setJustReserved({ title: gift.title, token: data.claimToken, expiresAt: data.expiresAt ?? null });
        setFeedback({
          type: 'ok',
          text: `Prontinho, ${chosenName}! "${gift.title}" está reservado no seu nome por ${HOLD_HOURS}h e saiu da lista. Depois de comprar, é só tocar em "Já comprei" aqui embaixo.`,
        });
      } else {
        setFeedback({
          type: 'ok',
          text: `Muito obrigado pelo carinho, ${chosenName}! ♥`,
        });
      }
      await fetchGifts();
    } catch {
      setFeedback({ type: 'err', text: 'Erro de conexão. Confira a internet e tente novamente.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmPurchase(token: string) {
    setFeedback(null);
    try {
      const res = await fetch('/api/gifts', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error ?? 'Não foi possível confirmar agora.' });
      } else {
        setJustReserved(null);
        setFeedback({ type: 'ok', text: 'Compra confirmada! Muito obrigado pelo carinho ♥' });
      }
      await fetchGifts();
    } catch {
      setFeedback({ type: 'err', text: 'Erro de conexão. Confira a internet e tente novamente.' });
    }
  }

  async function undoClaim(token: string) {
    if (!window.confirm('Deseja desmarcar esta sugestão?')) return;
    try {
      const res = await fetch(`/api/gifts?token=${encodeURIComponent(token)}`, { method: 'DELETE' });
      if (res.ok || res.status === 404) {
        // 404 = já tinha sido removida (ex.: pelos noivos); limpa o registro local também
        removeStoredClaimToken(token);
        await fetchGifts();
      } else {
        setFeedback({ type: 'err', text: 'Não foi possível desmarcar agora. Tente de novo em instantes.' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'Erro de conexão. Confira a internet e tente novamente.' });
    }
  }

  // Mesmo sem presentes disponíveis, quem tem reserva precisa ver a própria lista (confirmar, desistir)
  const hasAnyOption = gifts.length > 0 || Boolean(pix?.key) || Boolean(externalListUrl) || myClaims.length > 0;

  return (
    <div className="mt-6">
      {!startOpen && (
      <button
        type="button"
        className="btn-ghost min-h-11 px-5 text-sm text-ink/75"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? 'Ocultar sugestões' : buttonLabel}
        <svg
          viewBox="0 0 20 20"
          className={`h-4 w-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M5 8c1.8 1.7 3.4 3.4 5.2 5.2 1.6-1.9 3.2-3.6 4.9-5.2" />
        </svg>
      </button>
      )}

      <div
        id={panelId}
        className="grid transition-[grid-template-rows,opacity] duration-500 ease-[var(--ease-paper)]"
        style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0 }}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="overflow-hidden">
          <div className="pt-6 text-left">
            {feedback && (
              <div
                role="status"
                className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium ${
                  feedback.type === 'ok'
                    ? 'border border-emerald-800/20 bg-emerald-50 text-emerald-950'
                    : 'bg-brick/10 text-wine'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {justReserved && (
              <>
                <AddressBox address={deliveryAddress} highlight copiedLabel={copiedLabel} onCopy={copyText} />
                <ReservationHelp
                  token={justReserved.token}
                  expiresAt={justReserved.expiresAt}
                  copiedLabel={copiedLabel}
                  onCopy={copyText}
                  onConfirm={() => confirmPurchase(justReserved.token)}
                />
              </>
            )}

            {!loaded || (loading && gifts.length === 0) ? (
              <p className="font-hand py-6 text-center text-2xl text-ink/55">carregando sugestões...</p>
            ) : loadError && gifts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-ink/15 bg-[#fbf5ec] px-4 py-5 text-center text-sm text-ink-soft">
                <p>Não conseguimos carregar a lista agora.</p>
                <button
                  type="button"
                  onClick={() => fetchGifts()}
                  className="mt-2 text-xs font-semibold text-brick underline underline-offset-4"
                >
                  Tentar de novo
                </button>
              </div>
            ) : !hasAnyOption ? (
              <p className="rounded-xl border border-dashed border-ink/15 bg-[#fbf5ec] px-4 py-5 text-center text-sm text-ink-soft">
                {emptyText}
              </p>
            ) : (
              <div className="space-y-3">
                {/* Lista compacta e discreta de sugestões (miniaturas pequenas, sem vitrine comercial) */}
                {gifts.map((g) => {
                  // O servidor já esconde itens esgotados; isto só cobre o intervalo até a próxima atualização
                  const soldOut =
                    g.kind === 'product'
                      ? g.availableSlots <= 0
                      : g.kind === 'hybrid'
                        ? g.availableSlots <= 0 || !g.fullAvailable
                        : false;
                  const hMode: 'quota' | 'full' = g.kind === 'hybrid' ? hybridMode : 'full';
                  const isOpen = activeId === g.id && !soldOut;
                  const unitCents = g.priceCents;

                  return (
                    <article
                      key={g.id}
                      className={`rounded-xl border transition-colors ${
                        soldOut
                          ? 'border-ink/10 bg-[#f5eadc]/60 opacity-65'
                          : 'border-ink/12 bg-[#fbf5ec]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 p-3.5 sm:p-4">
                        {/* Miniatura discreta (56x56px) */}
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-[#f3e6d4]">
                          {g.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={g.imageUrl}
                              alt={g.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="grid h-full w-full place-items-center text-xl">
                              {g.emoji || (g.kind === 'quota' ? '✨' : '🎁')}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="font-serif text-xl leading-snug text-ink">{g.title}</h3>
                          {g.description && (
                            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{g.description}</p>
                          )}
                          {unitCents > 0 && !soldOut && (
                            <p className="mt-1 text-xs font-medium text-ink/65">
                              {g.kind === 'quota'
                                ? `Sugestão via Pix · ${formatCents(unitCents)}`
                                : g.kind === 'hybrid'
                                  ? `Valor aprox. ${formatCents(unitCents * g.totalSlots)} · cotas de ${formatCents(unitCents)}`
                                  : `Valor aprox. ${formatCents(unitCents)}`}
                            </p>
                          )}
                          {g.kind === 'hybrid' && !soldOut && g.claimedSlots > 0 && (
                            <p className="mt-0.5 text-xs text-ink/55">
                              Faltam {g.availableSlots} de {g.totalSlots} cotas
                            </p>
                          )}
                          {soldOut && (
                            <p className="mt-1 text-xs font-medium text-wine">Já escolhido ♥</p>
                          )}
                        </div>

                        {!soldOut && (
                          <button
                            type="button"
                            onClick={() => openClaimDrawer(g.id)}
                            className="shrink-0 rounded-full border border-ink/20 bg-cream px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-brick hover:text-brick"
                          >
                            {isOpen ? 'Fechar' : 'Ver opção'}
                          </button>
                        )}
                      </div>

                      {isOpen && (
                        <div className="anim-fade space-y-3.5 border-t border-dashed border-ink/12 bg-cream/55 p-4">
                          {!guestDisplayName && (
                            <div>
                              <label className="block text-xs font-semibold text-ink">Seu nome</label>
                              <input
                                value={manualName}
                                onChange={(e) => setManualName(e.target.value)}
                                placeholder="Nome e sobrenome"
                                className="field mt-1 py-2 text-sm"
                              />
                            </div>
                          )}

                          {g.kind === 'hybrid' && (
                            <div className="inline-flex w-full rounded-full bg-ink/5 p-1 text-xs font-semibold">
                              {(['full', 'quota'] as const).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => {
                                    setHybridMode(m);
                                    setQty(1);
                                  }}
                                  className={`flex-1 rounded-full px-3 py-2 transition-colors ${
                                    hMode === m ? 'bg-cream text-ink shadow-xs' : 'text-ink/60'
                                  }`}
                                >
                                  {m === 'full' ? 'Comprar o presente inteiro' : 'Ajudar com cotas via Pix'}
                                </button>
                              ))}
                            </div>
                          )}

                          {g.kind === 'quota' || (g.kind === 'hybrid' && hMode === 'quota') ? (
                            <>
                              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fdf8f1] px-3.5 py-2.5 text-xs">
                                <span className="text-ink/75">
                                  Quantidade: <strong className="text-ink">{qty}</strong> ({formatCents(unitCents * qty)})
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                                    disabled={qty <= 1}
                                    className="grid h-7 w-7 place-items-center rounded-full border border-ink/20 text-sm disabled:opacity-30"
                                  >
                                    −
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setQty((q) => Math.min(maxQty(g), q + 1))}
                                    disabled={qty >= maxQty(g)}
                                    className="grid h-7 w-7 place-items-center rounded-full border border-ink/20 text-sm disabled:opacity-30"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>

                              {pix?.key && (
                                <PixCopyBox
                                  pix={pix}
                                  amountReais={(unitCents * qty) / 100}
                                  txid={`PRESENTE${g.id}`}
                                  copiedLabel={copiedLabel}
                                  onCopy={copyText}
                                />
                              )}

                              <div>
                                <label className="block text-xs font-semibold text-ink">
                                  Mensagem para os noivos (opcional)
                                </label>
                                <input
                                  value={note}
                                  onChange={(e) => setNote(e.target.value)}
                                  maxLength={250}
                                  placeholder="Deixe um recadinho se quiser..."
                                  className="field mt-1 py-2 text-sm"
                                />
                              </div>

                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => submitClaim(g, 'quota')}
                                className="btn-primary min-h-10 w-full text-xs sm:text-sm"
                              >
                                {submitting ? 'Enviando...' : 'Avisar os noivos'}
                              </button>
                            </>
                          ) : (
                            <>
                              <p className="rounded-lg bg-[#fdf8f1] px-3.5 py-2.5 text-xs leading-relaxed text-ink">
                                <strong>Marque antes de comprar</strong>, por favor: assim ele fica marcado no seu
                                nome na hora e ninguém compra repetido. Depois de marcar, mostramos o endereço para entrega e
                                você tem {HOLD_HOURS}h para confirmar a compra.
                              </p>

                              {g.storeLinks.length > 0 && (
                                <div>
                                  <p className="text-xs font-semibold text-ink">
                                    {g.storeLinks.length > 1 ? 'Escolha a loja que preferir' : 'Onde encontrar'}
                                  </p>
                                  <div className="mt-1.5 flex flex-wrap gap-2">
                                    {g.storeLinks.map((l) => (
                                      <a
                                        key={l.url}
                                        href={l.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="rounded-full border border-ink/20 bg-cream px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-brick hover:text-brick"
                                      >
                                        {l.label} ↗
                                      </a>
                                    ))}
                                  </div>
                                  <p className="mt-1.5 text-[0.7rem] text-ink/50">
                                    Os links são referência: pode comprar em outra loja se achar melhor.
                                  </p>
                                </div>
                              )}

                              <div>
                                <label className="block text-xs font-semibold text-ink">
                                  Mensagem para os noivos (opcional)
                                </label>
                                <input
                                  value={note}
                                  onChange={(e) => setNote(e.target.value)}
                                  maxLength={250}
                                  placeholder="Deixe um recadinho se quiser..."
                                  className="field mt-1 py-2 text-sm"
                                />
                              </div>

                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => submitClaim(g, 'full')}
                                className="btn-primary min-h-10 w-full text-xs sm:text-sm"
                              >
                                {submitting ? 'Salvando...' : 'Vou dar este presente — marcar no meu nome'}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}

                {/* Opção discreta de chave Pix livre */}
                {pix?.key && (
                  <div className="rounded-xl border border-dashed border-ink/15 bg-[#fbf5ec]/80 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-serif text-lg text-ink">Prefere usar nossa chave Pix livremente?</p>
                        <p className="text-xs text-ink-soft">Qualquer lembrança simbólica é recebida com muito carinho.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openClaimDrawer('symbolic')}
                        className="rounded-full border border-ink/20 bg-cream px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-brick hover:text-brick"
                      >
                        {activeId === 'symbolic' ? 'Fechar' : 'Ver chave Pix'}
                      </button>
                    </div>

                    {activeId === 'symbolic' && (
                      <div className="anim-fade mt-4 space-y-3 border-t border-dashed border-ink/12 pt-3.5">
                        <PixCopyBox
                          pix={pix}
                          amountReais={
                            symbolicValue && Number(symbolicValue.replace(',', '.')) > 0
                              ? Number(symbolicValue.replace(',', '.'))
                              : undefined
                          }
                          txid="CARINHONOIVOS"
                          copiedLabel={copiedLabel}
                          onCopy={copyText}
                        />

                        {!guestDisplayName && (
                          <input
                            value={manualName}
                            onChange={(e) => setManualName(e.target.value)}
                            placeholder="Seu nome (para agradecermos)"
                            className="field py-2 text-sm"
                          />
                        )}
                        <input
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          maxLength={250}
                          placeholder="Deixar um recadinho pros noivos (opcional)"
                          className="field py-2 text-sm"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => submitClaim(null)}
                          className="btn-ghost min-h-10 w-full text-xs"
                        >
                          {submitting ? 'Enviando...' : 'Enviar recadinho aos noivos'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {externalListUrl && (
                  <div className="pt-2 text-center">
                    <a
                      href={externalListUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-brick underline decoration-wavy underline-offset-4"
                    >
                      Ver lista externa ↗
                    </a>
                  </div>
                )}

                {myClaims.length > 0 && (
                  <div className="mt-4 rounded-xl border border-dashed border-ink/15 bg-cream/50 p-3.5 text-xs">
                    <p className="font-semibold text-ink/60">Registrado por você neste aparelho:</p>
                    <ul className="mt-1.5 space-y-1">
                      {myClaims.map((c) => (
                        <li key={c.claimToken} className="flex items-center justify-between gap-2">
                          <span className="text-ink/80">
                            {c.giftTitle}
                            {c.mode === 'quota' || (c.mode === null && !c.needsAddress && c.giftId !== null)
                              ? ` · ${c.quantity} cota${c.quantity > 1 ? 's' : ''}`
                              : ''}
                            {c.needsAddress && c.status === 'pending' && c.expiresAt && (
                              <span className="block text-[0.7rem] text-amber-800">
                                Reservado até {formatWhen(c.expiresAt)} · confirme depois de comprar
                              </span>
                            )}
                            {c.needsAddress && c.status === 'expired' && (
                              <span className="block text-[0.7rem] text-ink/50">
                                A reserva expirou e o presente voltou para a lista. Se já comprou, confirme:
                              </span>
                            )}
                            {c.needsAddress && c.status === 'confirmed' && (
                              <span className="block text-[0.7rem] font-semibold text-emerald-800">Compra confirmada ✓</span>
                            )}
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {c.needsAddress && c.status !== 'confirmed' && (
                              <button
                                type="button"
                                onClick={() => confirmPurchase(c.claimToken)}
                                className="rounded-full bg-brick px-2.5 py-1 font-semibold text-cream hover:bg-wine"
                              >
                                Já comprei
                              </button>
                            )}
                            {!(c.needsAddress && c.status === 'confirmed') && (
                              <button
                                type="button"
                                onClick={() => undoClaim(c.claimToken)}
                                className="text-ink/45 underline hover:text-brick"
                              >
                                {c.needsAddress ? 'desistir' : 'desmarcar'}
                              </button>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {myClaims.some((c) => c.needsAddress && c.status !== 'expired') && !justReservedTitle && (
                      <div className="mt-3">
                        <AddressBox address={deliveryAddress} copiedLabel={copiedLabel} onCopy={copyText} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ReservationHelp({
  token,
  expiresAt,
  copiedLabel,
  onCopy,
  onConfirm,
}: {
  token: string;
  expiresAt: string | null;
  copiedLabel: string | null;
  onCopy: (text: string, tag: string) => void;
  onConfirm: () => void;
}) {
  const link = typeof window !== 'undefined' ? `${window.location.origin}/presentes?reserva=${encodeURIComponent(token)}` : '';
  return (
    <div className="mb-4 rounded-xl border border-ink/12 bg-cream/60 p-4 text-left text-sm">
      <p className="font-semibold text-ink">⏳ Falta só confirmar a compra</p>
      <p className="mt-1 text-xs leading-relaxed text-ink/70">
        A reserva vale {expiresAt ? `até ${formatWhen(expiresAt)}` : `por ${HOLD_HOURS}h`}. Se não confirmar até lá, o
        presente volta para a lista. Vai comprar em outro aparelho? Guarde este link para confirmar por lá.
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button type="button" onClick={onConfirm} className="rounded-full bg-brick px-3.5 py-1.5 text-xs font-semibold text-cream hover:bg-wine">
          Já comprei ✓
        </button>
        <button
          type="button"
          onClick={() => onCopy(link, 'confirm-link')}
          className="rounded-full border border-ink/20 px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-brick hover:text-brick"
        >
          {copiedLabel === 'confirm-link' ? 'Link copiado ✓' : 'Copiar link de confirmação'}
        </button>
      </div>
    </div>
  );
}

/** Máximo de cotas que dá para escolher de uma vez (20 = MAX_QUOTA_QTY em lib/repo.ts). */
function maxQty(g: PublicGift): number {
  return g.kind === 'hybrid' ? Math.max(1, Math.min(20, g.availableSlots)) : 20;
}

function AddressBox({
  address,
  highlight = false,
  copiedLabel,
  onCopy,
}: {
  address: string | null;
  highlight?: boolean;
  copiedLabel: string | null;
  onCopy: (text: string, tag: string) => void;
}) {
  return (
    <div
      className={`mb-4 rounded-xl border p-4 text-left text-sm ${
        highlight ? 'border-brick/30 bg-[#fdf8f1]' : 'border-ink/12 bg-[#fdf8f1]'
      }`}
    >
      <p className="font-semibold text-ink">📦 Endereço para entrega</p>
      {address ? (
        <>
          <p className="mt-1.5 whitespace-pre-line text-ink/80">{address}</p>
          <button
            type="button"
            onClick={() => onCopy(address, 'address')}
            className="mt-2.5 rounded-full border border-ink/20 px-3 py-1 text-xs font-semibold text-ink hover:border-brick hover:text-brick"
          >
            {copiedLabel === 'address' ? 'Copiado ✓' : 'Copiar endereço'}
          </button>
        </>
      ) : (
        <p className="mt-1.5 text-ink/70">
          Os noivos ainda vão informar o endereço por aqui. Se preferir, fale direto com eles. 🙂
        </p>
      )}
    </div>
  );
}

function PixCopyBox({
  pix,
  amountReais,
  txid,
  copiedLabel,
  onCopy,
}: {
  pix: PublicPixInfo;
  amountReais?: number;
  txid: string;
  copiedLabel: string | null;
  onCopy: (text: string, tag: string) => void;
}) {
  const brcode = buildPixCopyPaste({
    pixKey: pix.key,
    receiverName: pix.receiverName,
    city: pix.city,
    amount: amountReais,
    txid,
  });

  const tagCode = `brcode-${txid}-${amountReais ?? 'free'}`;
  const tagKey = `key-${txid}`;

  return (
    <div className="rounded-lg border border-ink/12 bg-[#fdf8f1] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-ink/55">Chave Pix ({pix.receiverName})</p>
          <p className="font-mono font-semibold break-all text-ink">{pix.key}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onCopy(pix.key, tagKey)}
            className="rounded-full border border-ink/20 px-3 py-1 font-semibold text-ink hover:border-brick hover:text-brick"
          >
            {copiedLabel === tagKey ? 'Copiada ✓' : 'Copiar chave'}
          </button>
          {brcode && (
            <button
              type="button"
              onClick={() => onCopy(brcode, tagCode)}
              className="rounded-full bg-brick px-3 py-1 font-semibold text-cream hover:bg-wine"
            >
              {copiedLabel === tagCode ? 'Copiado ✓' : 'Pix Copia e Cola'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
