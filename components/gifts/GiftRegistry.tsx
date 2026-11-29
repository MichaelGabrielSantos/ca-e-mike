'use client';

import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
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
  const { invite, editToken, guestDisplayName, pix: contextPix, applyInviteCode } = useGuest();
  const isLogged = Boolean(invite || editToken);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [gifts, setGifts] = useState<PublicGift[]>([]);
  const [pix, setPix] = useState<PublicPixInfo | null>(contextPix);
  const [myClaims, setMyClaims] = useState<OwnClaim[]>([]);

  const [activeId, setActiveId] = useState<number | 'symbolic' | null>(null);
  const [qty, setQty] = useState(1);
  const [symbolicValue, setSymbolicValue] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [codeInput, setCodeInput] = useState('');
  const [codeErr, setCodeErr] = useState<string | null>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const panelId = useId();

  useEffect(() => {
    if (contextPix) setPix(contextPix);
  }, [contextPix]);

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

  async function handleUnlockInvite(e: FormEvent) {
    e.preventDefault();
    setCodeErr(null);
    const res = await applyInviteCode(codeInput);
    if (!res.ok) {
      setCodeErr(res.error ?? 'Código não encontrado.');
    } else {
      setCodeInput('');
    }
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
          guestName: guestDisplayName ?? undefined,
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
          ? `Muito obrigado pelo carinho${guestDisplayName ? `, ${guestDisplayName}` : ''}! Registramos sua escolha de "${gift.title}" ♥`
          : `Muito obrigado pelo carinho${guestDisplayName ? `, ${guestDisplayName}` : ''}! Recebemos seu recadinho ♥`,
      });
      await fetchGifts();
    } catch {
      setFeedback({ type: 'err', text: 'Erro de conexão. Confere a internet e tenta de novo?' });
    } finally {
      setSubmitting(false);
    }
  }

  async function undoClaim(token: string) {
    if (!window.confirm('Deseja liberar essa reserva para que fique disponível novamente na lista?')) return;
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
            <div className="mb-6 rounded-2xl border border-dashed border-brick/30 bg-[#fdead5]/55 px-4 py-3.5 text-center text-sm leading-relaxed text-ink-soft">
              <strong className="font-semibold text-ink">Lembrete de coração:</strong> não precisa se preocupar em dar presente — ter você à mesa com a gente já é tudo! Mas, se quiser fazer um mimo, você pode escolher uma cota divertida via Pix, reservar um presente pelo link ou mandar um Pix simbólico de qualquer valor.
            </div>

            {/* Status de identificação do convidado para poder reservar cotas/presentes */}
            {isLogged ? (
              <p className="mb-5 text-center text-xs text-ink/60">
                Convidado identificado:{' '}
                <strong className="font-semibold text-ink">{guestDisplayName ?? invite?.label ?? 'Confirmado'}</strong> ✓ (ao confirmar uma cota ou presente, avisamos os demais automaticamente para ninguém comprar repetido).
              </p>
            ) : (
              <form
                onSubmit={handleUnlockInvite}
                className="mb-6 rounded-2xl border border-ink/15 bg-[#fdf8f1] p-4"
              >
                <p className="text-sm font-semibold text-ink">
                  Vai escolher uma cota ou reservar um presente?
                </p>
                <p className="mt-0.5 text-xs text-ink/65">
                  Ative o código do seu convite individual (ou confirme sua presença logo acima) para podermos marcar o item como reservado por você:
                </p>
                <div className="mt-2.5 flex gap-2">
                  <input
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="Cole seu código ou link de convite"
                    className="field py-2 text-sm"
                  />
                  <button type="submit" className="btn-primary min-h-10 shrink-0 px-4 text-sm">
                    Entrar
                  </button>
                </div>
                {codeErr && <p className="mt-1.5 text-xs font-medium text-brick">{codeErr}</p>}
              </form>
            )}

            {feedback && (
              <div
                role="status"
                className={`mb-6 rounded-2xl px-4 py-3.5 text-sm font-medium ${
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
              <div className="space-y-4">
                {/* Card de Pix Simbólico Livre */}
                {pix?.key && (
                  <div className="rounded-2xl border border-dashed border-brick/35 bg-[#fbf5ec] p-5 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="max-w-md">
                        <span className="inline-block rounded-full bg-brick/10 px-2.5 py-0.5 text-xs font-bold text-brick">
                          valor livre • simbólico
                        </span>
                        <h3 className="mt-1.5 font-serif text-2xl text-ink">
                          ☕ Pix simbólico (qualquer valor!)
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                          Quer mandar um café pros noivos, um sorvete na lua de mel ou qualquer valor simbólico sem escolher item? Fique totalmente à vontade!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openClaimDrawer('symbolic')}
                        className="btn-ghost min-h-10 shrink-0 px-4 text-sm"
                      >
                        {activeId === 'symbolic' ? 'Fechar' : 'Ver Pix'}
                      </button>
                    </div>

                    {activeId === 'symbolic' && (
                      <div className="anim-fade mt-5 border-t border-dashed border-ink/15 pt-4">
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

                        {isLogged && (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => submitClaim(null)}
                            className="btn-primary mt-4 min-h-11 w-full text-sm"
                          >
                            {submitting ? 'Enviando...' : 'Já fiz o Pix / Enviar recadinho pros noivos ♥'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Lista de Presentes (Cotas bem-humoradas e Produtos com Link) */}
                {gifts.map((g) => {
                  const soldOut = g.availableSlots <= 0;
                  const isOpen = activeId === g.id && !soldOut;
                  const totalReais = (g.priceCents * g.totalSlots) / 100;
                  const unitCents = g.priceCents;
                  const progressPct = Math.min(100, Math.round((g.claimedSlots / g.totalSlots) * 100));

                  return (
                    <div
                      key={g.id}
                      className={`rounded-2xl border p-5 transition-colors ${
                        soldOut
                          ? 'border-ink/10 bg-[#f5eadc]/70 opacity-75'
                          : 'border-ink/15 bg-[#fdf8f1] shadow-xs hover:border-brick/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink/75">
                              {g.kind === 'quota' ? 'cotas via Pix' : 'presente / loja'}
                            </span>
                            {soldOut ? (
                              <span className="rounded-full bg-brick/15 px-2.5 py-0.5 text-xs font-bold text-brick">
                                {g.kind === 'quota' ? 'Todas as cotas preenchidas ♥' : 'Já escolhido com carinho ♥'}
                              </span>
                            ) : g.kind === 'quota' ? (
                              <span className="text-xs font-semibold text-emerald-900">
                                {g.availableSlots} de {g.totalSlots} cota{g.totalSlots > 1 ? 's' : ''} disponíve{g.availableSlots > 1 ? 'is' : 'l'}
                              </span>
                            ) : g.totalSlots > 1 ? (
                              <span className="text-xs font-semibold text-emerald-900">
                                Restam {g.availableSlots} de {g.totalSlots}
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-emerald-900">Disponível</span>
                            )}
                          </div>

                          <h3 className="mt-2 font-serif text-2xl leading-snug text-ink">
                            {g.emoji && <span className="mr-2">{g.emoji}</span>}
                            {g.title}
                          </h3>
                          {g.description && (
                            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{g.description}</p>
                          )}

                          {/* Barra de cotas */}
                          {g.kind === 'quota' && g.totalSlots > 1 && (
                            <div className="mt-3 max-w-sm">
                              <div className="h-2 overflow-hidden rounded-full bg-ink/10">
                                <div
                                  className="h-full rounded-full bg-brick transition-all duration-500"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                              <p className="mt-1 text-xs text-ink/55">
                                {g.totalSlots} cotas de <strong className="text-ink">{formatCents(unitCents)}</strong> (total do item: {formatBRL(totalReais)})
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          {unitCents > 0 && (
                            <div className="text-right">
                              <span className="font-serif text-2xl text-ink tabular-nums">
                                {formatCents(unitCents)}
                              </span>
                              {g.kind === 'quota' && (
                                <span className="block text-xs text-ink/55">por cota</span>
                              )}
                            </div>
                          )}

                          {!soldOut && (
                            <button
                              type="button"
                              onClick={() => openClaimDrawer(g.id)}
                              className="btn-primary min-h-10 px-4 text-sm"
                            >
                              {isOpen
                                ? 'Fechar'
                                : g.kind === 'quota'
                                  ? 'Escolher cota'
                                  : 'Presentear'}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Área expandida para confirmar cota ou reservar link de loja */}
                      {isOpen && (
                        <div className="anim-fade mt-5 border-t border-dashed border-ink/15 pt-4">
                          {!isLogged ? (
                            <p className="rounded-xl bg-brick/10 px-4 py-3 text-sm text-wine">
                              Para confirmar este presente e avisar os demais convidados, informe o código do seu convite na caixinha logo acima (ou preencha sua confirmação de presença primeiro!).
                            </p>
                          ) : g.kind === 'quota' ? (
                            <div className="space-y-4">
                              {g.availableSlots > 1 && (
                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream/80 px-4 py-3">
                                  <div>
                                    <p className="text-sm font-semibold text-ink">Quantas cotas você quer dar?</p>
                                    <p className="text-xs text-ink/60">
                                      Cada cota: {formatCents(unitCents)} · Total escolhido:{' '}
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
                                      onClick={() => setQty((q) => Math.min(g.availableSlots, q + 1))}
                                      disabled={qty >= g.availableSlots}
                                      className="grid h-9 w-9 place-items-center rounded-full border border-ink/20 text-lg disabled:opacity-30"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              )}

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
                                  A chave Pix será adicionada em breve pelos noivos, mas você já pode reservar sua cota abaixo!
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
                            </div>
                          ) : (
                            <div className="space-y-4">
                              <p className="text-sm leading-relaxed text-ink-soft">
                                Você pode comprar o presente pelo link sugerido abaixo (ou onde preferir!) e clicar em <strong className="text-ink">Confirmar presente</strong> para marcarmos como escolhido na lista — assim ninguém compra a mesma coisa.
                              </p>

                              <div className="flex flex-wrap gap-3">
                                {g.productUrl && (
                                  <a
                                    href={g.productUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn-ghost min-h-11 flex-1 text-sm"
                                  >
                                    Abrir sugestão na loja ↗
                                  </a>
                                )}
                                {pix?.key && unitCents > 0 && (
                                  <span className="self-center text-xs text-ink/60">
                                    (Ou, se preferir dar o valor no Pix, nossa chave é <code>{pix.key}</code>)
                                  </span>
                                )}
                              </div>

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
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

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

                {/* Reservas do próprio convidado (com opção de desfazer caso tenha clicado sem querer) */}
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
                            desfazer reserva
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
    <div className="mt-3 rounded-xl border border-ink/12 bg-cream/90 p-3.5 text-sm">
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

