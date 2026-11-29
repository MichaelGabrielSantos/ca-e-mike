'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { CLAIM_TOKENS_KEY, safeLocal, useGuest, type PublicPixInfo } from '@/components/guest/GuestContext';
import { buildPixCopyPaste } from '@/lib/pix';
import { formatBRL } from '@/lib/rsvp';

interface PublicGift {
  id: number;
  title: string;
  description: string | null;
  kind: 'quota' | 'product';
  priceCents: number;
  totalSlots: number;
  claimedSlots: number;
  availableSlots: number;
  productUrl: string | null;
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

export function GiftRegistry({ emptyText, externalListUrl }: { emptyText: string; externalListUrl: string | null }) {
  const { invite, editToken, guestDisplayName, pix: contextPix } = useGuest();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [gifts, setGifts] = useState<PublicGift[]>([]);
  const [pix, setPix] = useState<PublicPixInfo | null>(contextPix);
  const [myClaims, setMyClaims] = useState<OwnClaim[]>([]);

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
      }
    } catch {
      /* mantém estado anterior */
    } finally {
      setLoading(false);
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
      window.prompt('Copie o código abaixo:', text);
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
    setQty(1);
    setSymbolicValue('');
    setNote('');
  }

  async function submitClaim(gift: PublicGift | null) {
    setFeedback(null);
    const chosenName = (guestDisplayName || manualName).trim();
    if (chosenName.length < 2) {
      setFeedback({ type: 'err', text: 'Escreve seu nome rapidinho para a gente saber de quem veio o carinho 🙂' });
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
          quantity: gift ? (gift.kind === 'quota' ? qty : 1) : 1,
          symbolicAmountReais: gift === null && Number.isFinite(parsedSymbolic) ? parsedSymbolic : undefined,
          note: note.trim() || undefined,
          inviteCode: invite?.code,
          editToken: editToken ?? undefined,
          guestName: chosenName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error ?? 'Não foi possível confirmar agora.' });
        await fetchGifts();
        return;
      }
      if (data.claimToken) addStoredClaimToken(data.claimToken);
      setActiveId(null);
      setNote('');
      setSymbolicValue('');
      setFeedback({
        type: 'ok',
        text: gift
          ? `Muito obrigado pelo carinho, ${chosenName}! Registramos seu presente "${gift.title}" ♥`
          : `Muito obrigado pelo carinho, ${chosenName}! Recebemos seu recadinho ♥`,
      });
      await fetchGifts();
    } catch {
      setFeedback({ type: 'err', text: 'Erro de conexão. Confere a internet e tenta de novo?' });
    } finally {
      setSubmitting(false);
    }
  }

  async function undoClaim(token: string) {
    if (!window.confirm('Deseja desfazer essa escolha?')) return;
    try {
      const res = await fetch(`/api/gifts?token=${encodeURIComponent(token)}`, { method: 'DELETE' });
      if (res.ok) {
        removeStoredClaimToken(token);
        await fetchGifts();
      }
    } catch {
      /* ignora */
    }
  }

  const hasAnyOption = gifts.length > 0 || Boolean(pix?.key) || Boolean(externalListUrl);

  return (
    <div className="mt-7">
      <button
        type="button"
        className="btn-ghost text-ink/85"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? 'Fechar sugestões de presentes' : 'Ver lista de presentes'}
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

      <div
        id={panelId}
        className="grid transition-[grid-template-rows,opacity] duration-500 ease-[var(--ease-paper)]"
        style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0 }}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="overflow-hidden">
          <div className="pt-8 text-left">
            {/* Lembrete acolhedor de zero obrigação */}
            <div className="mx-auto mb-7 max-w-2xl rounded-2xl border border-dashed border-brick/30 bg-[#fdead5]/55 px-5 py-4 text-center text-sm leading-relaxed text-ink-soft">
              <strong className="font-semibold text-ink">Lembrete de coração:</strong> não precisa se preocupar em dar presente — ter você à mesa com a gente já é tudo! Mas, se quiser fazer um mimo, preparamos cotas bem-humoradas via Pix, sugestões de presentes e Pix simbólico de qualquer valor.
            </div>

            {feedback && (
              <div
                role="status"
                className={`mx-auto mb-6 max-w-2xl rounded-2xl px-4 py-3.5 text-sm font-medium ${
                  feedback.type === 'ok'
                    ? 'border border-emerald-800/20 bg-emerald-50 text-emerald-950'
                    : 'bg-brick/10 text-wine'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {loading && gifts.length === 0 ? (
              <p className="font-hand py-8 text-center text-2xl text-brick/75">carregando a listinha...</p>
            ) : !hasAnyOption ? (
              <p className="font-hand py-6 text-center text-2xl text-brick/80">{emptyText}</p>
            ) : (
              <div className="space-y-6">
                {/* Card de Pix Simbólico Livre */}
                {pix?.key && (
                  <div className="rounded-2xl border border-dashed border-brick/35 bg-[#fbf5ec] p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="max-w-xl">
                        <span className="inline-block rounded-full bg-brick/10 px-2.5 py-0.5 text-xs font-bold text-brick">
                          valor livre • simbólico
                        </span>
                        <h3 className="mt-1.5 font-serif text-2xl text-ink">
                          ☕ Pix simbólico (qualquer valor!)
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                          Quer mandar um café pros noivos, um sorvete ou qualquer valor simbólico sem escolher item? Fique totalmente à vontade!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openClaimDrawer('symbolic')}
                        className="btn-ghost min-h-10 shrink-0 px-5 text-sm"
                      >
                        {activeId === 'symbolic' ? 'Fechar' : 'Fazer um Pix'}
                      </button>
                    </div>

                    {activeId === 'symbolic' && (
                      <div className="anim-fade mt-5 space-y-3.5 border-t border-dashed border-ink/15 pt-4">
                        {!guestDisplayName && (
                          <div>
                            <label className="block text-xs font-semibold text-ink">Seu nome</label>
                            <input
                              value={manualName}
                              onChange={(e) => setManualName(e.target.value)}
                              placeholder="Para sabermos de quem veio o carinho"
                              className="field mt-1 py-2.5 text-sm"
                            />
                          </div>
                        )}

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-ink">
                              Valor simbólico opcional (R$)
                            </label>
                            <input
                              type="number"
                              min="1"
                              step="any"
                              value={symbolicValue}
                              onChange={(e) => setSymbolicValue(e.target.value)}
                              placeholder="Ex.: 25 (ou deixe em branco)"
                              className="field mt-1 py-2.5 text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-ink">
                              Recadinho pros noivos (opcional)
                            </label>
                            <input
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              maxLength={250}
                              placeholder="Ex.: Um café por minha conta! ☕"
                              className="field mt-1 py-2.5 text-sm"
                            />
                          </div>
                        </div>

                        <PixCopyBox
                          pix={pix}
                          amountReais={
                            symbolicValue && Number(symbolicValue.replace(',', '.')) > 0
                              ? Number(symbolicValue.replace(',', '.'))
                              : undefined
                          }
                          txid="MIMONOIVOS"
                          copiedLabel={copiedLabel}
                          onCopy={copyText}
                        />

                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => submitClaim(null)}
                          className="btn-primary mt-2 min-h-11 w-full text-sm"
                        >
                          {submitting ? 'Enviando...' : 'Já fiz o Pix / Enviar recadinho pros noivos ♥'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Vitrine em Cards com Foto (Cotas bem-humoradas e Produtos com Link) */}
                {gifts.length > 0 && (
                  <div className="grid gap-5 sm:grid-cols-2">
                    {gifts.map((g) => {
                      // Produtos físicos travam quando escolhidos; cotas ficam sempre abertas sem mostrar preenchimento!
                      const soldOut = g.kind === 'product' && g.availableSlots <= 0;
                      const isOpen = activeId === g.id && !soldOut;
                      const unitCents = g.priceCents;

                      return (
                        <article
                          key={g.id}
                          className={`flex flex-col overflow-hidden rounded-2xl border transition-all ${
                            isOpen ? 'sm:col-span-2' : ''
                          } ${
                            soldOut
                              ? 'border-ink/10 bg-[#f5eadc]/70 opacity-75'
                              : 'border-ink/15 bg-[#fdf8f1] shadow-xs hover:border-brick/40'
                          }`}
                        >
                          <div className={isOpen ? 'grid sm:grid-cols-[16rem_1fr]' : 'flex flex-1 flex-col'}>
                            {/* Foto do produto ou da cota */}
                            <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-ink/8 bg-[#f7ece0] sm:border-b-0">
                              {g.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={g.imageUrl}
                                  alt={g.title}
                                  loading="lazy"
                                  className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[radial-gradient(rgb(52_37_31/0.06)_1px,transparent_1px)] [background-size:10px_10px] text-wine/70">
                                  <span className="text-5xl">{g.emoji || (g.kind === 'quota' ? '✨' : '🎁')}</span>
                                </div>
                              )}

                              {/* Etiqueta no canto da foto */}
                              <span className="absolute top-3 left-3 rounded-full bg-cream/92 px-3 py-1 text-[0.7rem] font-bold tracking-wide text-ink/80 shadow-xs backdrop-blur-xs">
                                {g.kind === 'quota' ? '✨ Cota via Pix' : '🎁 Sugestão de presente'}
                              </span>

                              {soldOut && (
                                <div className="absolute inset-0 grid place-items-center bg-ink/35 backdrop-blur-[1px]">
                                  <span className="rotate-[-4deg] rounded-full bg-cream px-4 py-1.5 font-hand text-2xl text-brick shadow-md">
                                    Já escolhido com carinho ♥
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Conteúdo do Card */}
                            <div className="flex flex-1 flex-col justify-between p-5">
                              <div>
                                <h3 className="font-serif text-2xl leading-snug text-ink">{g.title}</h3>
                                {g.description && (
                                  <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{g.description}</p>
                                )}
                              </div>

                              <div className="mt-5 flex items-end justify-between gap-3 border-t border-dashed border-ink/12 pt-4">
                                <div>
                                  {unitCents > 0 ? (
                                    <>
                                      <span className="block text-[0.7rem] font-semibold tracking-wider text-ink/50 uppercase">
                                        {g.kind === 'quota' ? 'Valor da cota' : 'Valor aproximado'}
                                      </span>
                                      <span className="font-serif text-2xl text-ink tabular-nums">
                                        {formatCents(unitCents)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-xs text-ink/55">Presente sugerido</span>
                                  )}
                                </div>

                                {!soldOut && (
                                  <button
                                    type="button"
                                    onClick={() => openClaimDrawer(g.id)}
                                    className="btn-primary min-h-10 px-5 text-sm"
                                  >
                                    {isOpen ? 'Fechar' : g.kind === 'quota' ? 'Presentear cota' : 'Presentear'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Área expandida para confirmar cota ou reservar link */}
                          {isOpen && (
                            <div className="anim-fade space-y-4 border-t border-dashed border-ink/15 bg-cream/55 p-5">
                              {guestDisplayName ? (
                                <p className="text-xs text-ink/60">
                                  Confirmando como <strong className="text-ink">{guestDisplayName}</strong> ✓
                                </p>
                              ) : (
                                <div>
                                  <label className="block text-xs font-semibold text-ink">Seu nome</label>
                                  <input
                                    value={manualName}
                                    onChange={(e) => setManualName(e.target.value)}
                                    placeholder="Para sabermos de quem veio o presente"
                                    className="field mt-1 py-2.5 text-sm"
                                  />
                                </div>
                              )}

                              {g.kind === 'quota' ? (
                                <>
                                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#fdf8f1] px-4 py-3">
                                    <div>
                                      <p className="text-sm font-semibold text-ink">Quantas cotas você quer dar?</p>
                                      <p className="text-xs text-ink/60">
                                        Cada cota: {formatCents(unitCents)} · Total:{' '}
                                        <strong className="text-ink">{formatCents(unitCents * qty)}</strong>
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                                        disabled={qty <= 1}
                                        className="grid h-9 w-9 place-items-center rounded-full border border-ink/20 text-lg disabled:opacity-30"
                                      >
                                        −
                                      </button>
                                      <span className="w-7 text-center font-serif text-2xl tabular-nums">{qty}</span>
                                      <button
                                        type="button"
                                        onClick={() => setQty((q) => Math.min(20, q + 1))}
                                        className="grid h-9 w-9 place-items-center rounded-full border border-ink/20 text-lg"
                                      >
                                        +
                                      </button>
                                    </div>
                                  </div>

                                  {pix?.key ? (
                                    <PixCopyBox
                                      pix={pix}
                                      amountReais={(unitCents * qty) / 100}
                                      txid={`PRESENTE${g.id}`}
                                      copiedLabel={copiedLabel}
                                      onCopy={copyText}
                                    />
                                  ) : (
                                    <p className="rounded-xl bg-paper/70 px-4 py-3 text-xs text-ink/70">
                                      A chave Pix será adicionada em breve pelos noivos, mas você já pode confirmar sua mensagem abaixo!
                                    </p>
                                  )}

                                  <div>
                                    <label className="block text-xs font-semibold text-ink">
                                      Quer deixar um recadinho bem-humorado junto? (opcional)
                                    </label>
                                    <input
                                      value={note}
                                      onChange={(e) => setNote(e.target.value)}
                                      maxLength={250}
                                      placeholder="Escreva uma mensagem pros noivos..."
                                      className="field mt-1 py-2.5 text-sm"
                                    />
                                  </div>

                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => submitClaim(g)}
                                    className="btn-primary min-h-11 w-full text-sm"
                                  >
                                    {submitting
                                      ? 'Confirmando...'
                                      : `Já fiz o Pix / Confirmar ${qty} cota${qty > 1 ? 's' : ''} (${formatCents(unitCents * qty)})`}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <p className="text-sm leading-relaxed text-ink-soft">
                                    Você pode comprar o presente pelo link sugerido abaixo (ou onde preferir!) e clicar em <strong className="text-ink">Vou dar este presente</strong> para marcarmos como escolhido — assim ninguém compra a mesma coisa.
                                  </p>

                                  {g.productUrl && (
                                    <a
                                      href={g.productUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="btn-ghost min-h-11 w-full text-sm"
                                    >
                                      Abrir produto na loja ↗
                                    </a>
                                  )}

                                  <div>
                                    <label className="block text-xs font-semibold text-ink">
                                      Recadinho pros noivos (opcional)
                                    </label>
                                    <input
                                      value={note}
                                      onChange={(e) => setNote(e.target.value)}
                                      maxLength={250}
                                      placeholder="Escreva uma mensagem pros noivos..."
                                      className="field mt-1 py-2.5 text-sm"
                                    />
                                  </div>

                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => submitClaim(g)}
                                    className="btn-primary min-h-11 w-full text-sm"
                                  >
                                    {submitting ? 'Reservando...' : 'Vou dar este presente! (marcar como escolhido)'}
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}

                {externalListUrl && (
                  <div className="pt-3 text-center">
                    <a
                      href={externalListUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-brick underline decoration-wavy underline-offset-4"
                    >
                      Ver lista externa complementar ↗
                    </a>
                  </div>
                )}

                {/* Reservas do próprio convidado */}
                {myClaims.length > 0 && (
                  <div className="mt-6 rounded-2xl border border-dashed border-ink/20 bg-cream/60 p-4">
                    <p className="text-xs font-bold tracking-wider text-ink/55 uppercase">
                      Presentes que você já confirmou
                    </p>
                    <ul className="mt-2 divide-y divide-ink/10 text-sm">
                      {myClaims.map((c) => (
                        <li key={c.claimToken} className="flex flex-wrap items-center justify-between gap-2 py-2">
                          <span>
                            <strong className="font-semibold text-ink">{c.giftTitle}</strong>
                            {c.quantity > 1 && <span className="text-ink/65"> ({c.quantity} cotas)</span>}
                            {c.amountCents > 0 && (
                              <span className="text-ink/60"> · {formatCents(c.amountCents)}</span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => undoClaim(c.claimToken)}
                            className="text-xs text-ink/45 underline hover:text-brick"
                          >
                            desfazer
                          </button>
                        </li>
                      ))}
                    </ul>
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
    <div className="mt-3 rounded-xl border border-ink/12 bg-[#fdf8f1] p-3.5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs text-ink/55">Chave Pix ({pix.receiverName})</p>
          <p className="font-mono text-sm font-semibold break-all text-ink">{pix.key}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onCopy(pix.key, tagKey)}
            className="rounded-full border border-ink/20 px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-brick hover:text-brick"
          >
            {copiedLabel === tagKey ? 'Chave copiada! ✓' : 'Copiar chave'}
          </button>
          {brcode && (
            <button
              type="button"
              onClick={() => onCopy(brcode, tagCode)}
              className="rounded-full bg-brick px-3.5 py-1.5 text-xs font-semibold text-cream transition-colors hover:bg-wine"
            >
              {copiedLabel === tagCode
                ? 'Pix Copia e Cola copiado! ✓'
                : amountReais
                  ? `Copiar Pix (${formatBRL(amountReais)})`
                  : 'Copiar Pix Copia e Cola'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
