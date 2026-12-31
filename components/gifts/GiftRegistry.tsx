'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CLAIM_TOKENS_KEY, safeLocal, useGuest, type PublicPixInfo } from '@/components/guest/GuestContext';
import { buildPixCopyPaste } from '@/lib/pix';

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
  totalValueCents: number;
  totalSlots: number;
  claimedSlots: number;
  availableSlots: number;
  storeLinks: StoreLink[];
  fullAvailable: boolean;
  imageUrl: string | null;
  emoji: string | null;
}

interface OwnClaim {
  claimToken: string;
  giftId: number | null;
  giftTitle: string;
  isMessage: boolean;
  isCustom?: boolean;
  quantity: number;
  amountCents: number;
  createdAt: string;
  mode: 'quota' | 'full' | null;
  paymentMethod: 'pix' | 'card' | null;
  needsAddress: boolean;
  status: 'confirmed' | 'pending' | 'expired';
  expiresAt: string | null;
}

type Sheet = { type: 'gift'; giftId: number } | { type: 'free' } | { type: 'message' } | { type: 'other' };
type Pay = 'pix' | 'card';
type Success =
  | { kind: 'pix'; name: string }
  | { kind: 'message'; name: string }
  | { kind: 'custom'; name: string; title: string }
  | { kind: 'store'; name: string; title: string; token: string; expiresAt: string | null };

const HOLD_HOURS = 48; // = HOLD_HOURS em lib/repo.ts
const MAX_QTY = 20; // = MAX_QUOTA_QTY em lib/repo.ts

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

function parseMoney(raw: string): number {
  const t = raw.trim().replace(/[R$\s]/g, '');
  const n = t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0;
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

/** Presente ainda dá para escolher (o servidor já esconde os esgotados; isto cobre o intervalo até atualizar). */
function isAvailable(g: PublicGift): boolean {
  if (g.kind === 'product') return g.availableSlots > 0;
  if (g.kind === 'hybrid') return g.availableSlots > 0;
  return true;
}

export function GiftRegistry({
  emptyText,
  externalListUrl,
  messagePrompt,
}: {
  emptyText: string;
  externalListUrl: string | null;
  messagePrompt: string;
}) {
  const { invite, editToken, guestDisplayName, pix: contextPix } = useGuest();

  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [gifts, setGifts] = useState<PublicGift[]>([]);
  const [pix, setPix] = useState<PublicPixInfo | null>(contextPix);
  const [card, setCard] = useState(false);
  const [myClaims, setMyClaims] = useState<OwnClaim[]>([]);
  const [deliveryAddress, setDeliveryAddress] = useState<string | null>(null);
  const [customGifts, setCustomGifts] = useState<string[]>([]);
  const [banner, setBanner] = useState<{ type: 'ok' | 'info' | 'err'; text: string; retryToken?: string } | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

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
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setGifts(data.gifts ?? []);
        if (data.pix) setPix(data.pix);
        setCard(Boolean(data.card));
        setMyClaims(data.myClaims ?? []);
        setCustomGifts(Array.isArray(data.customGifts) ? data.customGifts : []);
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

  // Link de confirmação (/presentes?reserva=TOKEN) e volta do Mercado Pago (?pagamento=retorno&...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reserva = params.get('reserva')?.trim() ?? '';
    if (reserva.length >= 20 && reserva.length <= 64) addStoredClaimToken(reserva);

    if (params.get('pagamento') === 'retorno') {
      const token = params.get('external_reference')?.trim() ?? '';
      const paymentId = (params.get('payment_id') || params.get('collection_id') || '').trim();
      const status = (params.get('status') || params.get('collection_status') || '').trim();
      // limpa a URL para não reprocessar ao recarregar
      const clean = new URL(window.location.href);
      for (const k of [...clean.searchParams.keys()]) if (k !== 'convite') clean.searchParams.delete(k);
      window.history.replaceState({}, '', clean.toString());
      if (token.length >= 20 && token.length <= 64) {
        addStoredClaimToken(token);
        void verifyPayment(token, paymentId, status).then(() => fetchGifts());
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchGifts();
  }, [fetchGifts]);

  async function verifyPayment(token: string, paymentId: string, urlStatus: string) {
    setBanner({ type: 'info', text: 'Conferindo seu pagamento…' });
    requestAnimationFrame(() => document.getElementById('gift-banner')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    try {
      const qs = new URLSearchParams({ token });
      if (/^\d+$/.test(paymentId)) qs.set('payment_id', paymentId);
      const res = await fetch(`/api/payments/mercadopago?${qs}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      const provider: string = data.providerStatus ?? urlStatus;
      if (data.status === 'confirmed') {
        setBanner({ type: 'ok', text: 'Pagamento aprovado! Muito, muito obrigado pelo carinho ♥' });
      } else if (provider === 'in_process' || provider === 'pending' || provider === 'authorized') {
        setBanner({
          type: 'info',
          text: 'Seu pagamento está em análise pelo Mercado Pago. Assim que for aprovado, a gente recebe o aviso. Obrigado ♥',
        });
      } else if (data.status === 'pending') {
        setBanner({
          type: 'err',
          text: 'O pagamento não foi concluído. Pode tentar de novo, ou usar o Pix se preferir.',
          retryToken: token,
        });
      } else {
        setBanner({ type: 'err', text: 'O pagamento não foi concluído. Se quiser, escolha o presente de novo 🙂' });
      }
    } catch {
      setBanner({ type: 'err', text: 'Não conseguimos conferir o pagamento agora. Recarregue a página em instantes.' });
    }
  }

  async function retryCard(token: string) {
    setBanner({ type: 'info', text: 'Abrindo o pagamento…' });
    try {
      const res = await fetch('/api/payments/mercadopago', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setBanner({ type: 'err', text: data.error ?? 'Não foi possível abrir o pagamento agora.' });
      await fetchGifts();
    } catch {
      setBanner({ type: 'err', text: 'Erro de conexão. Confira a internet e tente novamente.' });
    }
  }

  async function copyText(text: string, tag: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('Copie abaixo:', text);
    }
    setCopiedLabel(tag);
    setTimeout(() => setCopiedLabel(null), 2200);
  }

  async function confirmPurchase(token: string): Promise<boolean> {
    try {
      const res = await fetch('/api/gifts', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error ?? 'Não foi possível confirmar agora.' });
        return false;
      }
      setBanner({ type: 'ok', text: 'Compra confirmada! Muito obrigado pelo carinho ♥' });
      return true;
    } catch {
      setBanner({ type: 'err', text: 'Erro de conexão. Confira a internet e tente novamente.' });
      return false;
    } finally {
      await fetchGifts();
    }
  }

  async function undoClaim(c: OwnClaim) {
    const question = c.isMessage
      ? 'Apagar este recado?'
      : c.isCustom
        ? 'Tirar este presente da lista? (Os noivos deixam de ver o registro.)'
        : c.paymentMethod === 'card'
        ? 'Desistir deste pagamento no cartão?'
        : c.needsAddress
          ? 'Desistir da reserva? O presente volta para a lista.'
          : 'Desmarcar este registro?';
    if (!window.confirm(question)) return;
    try {
      const res = await fetch(`/api/gifts?token=${encodeURIComponent(c.claimToken)}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (res.ok || res.status === 404) {
        // 404 = já tinha sido removida (ex.: pelos noivos); limpa o registro local também
        removeStoredClaimToken(c.claimToken);
        await fetchGifts();
      } else {
        setBanner({ type: 'err', text: data.error ?? 'Não foi possível desmarcar agora. Tente de novo em instantes.' });
      }
    } catch {
      setBanner({ type: 'err', text: 'Erro de conexão. Confira a internet e tente novamente.' });
    }
  }

  const available = gifts.filter(isAvailable);
  const activeGift = sheet?.type === 'gift' ? gifts.find((g) => g.id === sheet.giftId) ?? null : null;
  const hasStoreReservation = myClaims.some((c) => c.needsAddress && c.status !== 'expired');

  return (
    <div className="mt-8 text-left">
      {banner && (
        <div
          id="gift-banner"
          role="status"
          className={`mb-5 scroll-mt-6 rounded-2xl px-4 py-3.5 text-sm font-medium ${
            banner.type === 'ok'
              ? 'border border-emerald-800/20 bg-emerald-50 text-emerald-950'
              : banner.type === 'info'
                ? 'border border-ink/10 bg-paper text-ink'
                : 'bg-brick/10 text-wine'
          }`}
        >
          {banner.text}
          {banner.retryToken && (
            <button
              type="button"
              onClick={() => retryCard(banner.retryToken!)}
              className="mt-2 block rounded-full bg-brick px-4 py-1.5 text-xs font-semibold text-cream hover:bg-wine"
            >
              Tentar pagar de novo
            </button>
          )}
        </div>
      )}

      {!loaded || (loading && gifts.length === 0) ? (
        <p className="font-hand py-10 text-center text-2xl text-ink/55">carregando sugestões…</p>
      ) : loadError && gifts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink/15 bg-[#fbf5ec] px-4 py-6 text-center text-sm text-ink-soft">
          <p>Não conseguimos carregar a lista agora.</p>
          <button
            type="button"
            onClick={() => fetchGifts()}
            className="mt-2 text-xs font-semibold text-brick underline underline-offset-4"
          >
            Tentar de novo
          </button>
        </div>
      ) : (
        <>
          {pix?.key && (
            <button
              type="button"
              onClick={() => setSheet({ type: 'free' })}
              className="group mb-5 flex w-full items-center gap-4 rounded-2xl bg-gradient-to-br from-brick to-wine p-4 text-left text-cream shadow-[0_14px_30px_-18px_rgb(52_37_31/0.7)] transition active:scale-[0.99] sm:p-5"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-cream/15 text-2xl" aria-hidden="true">
                💛
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-xl leading-tight">Mandar um Pix de qualquer valor</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-cream/85">
                  O jeito mais simples: sem taxa e você escolhe o valor. Qualquer quantia é recebida com muito carinho.
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-cream px-3.5 py-2 text-xs font-bold text-brick transition group-hover:bg-white">
                Ver o Pix
              </span>
            </button>
          )}

          {deliveryAddress && (
            <p className="mb-3 text-center text-xs text-ink-soft">
              📦 Vai mandar pela loja?{' '}
              <a href="#endereco" className="font-semibold text-brick underline underline-offset-4 hover:text-wine">
                Ver nosso endereço de entrega ↓
              </a>
            </p>
          )}

          {available.length === 0 && !pix?.key ? (
            <p className="rounded-2xl border border-dashed border-ink/15 bg-[#fbf5ec] px-4 py-6 text-center text-sm text-ink-soft">
              {emptyText}
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {available.map((g) => (
                <li key={g.id}>
                  <GiftCard gift={g} onChoose={() => setSheet({ type: 'gift', giftId: g.id })} />
                </li>
              ))}
            </ul>
          )}

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {pix?.key && (
              <button
                type="button"
                onClick={() => setSheet({ type: 'free' })}
                className="group rounded-2xl border-2 border-brick/35 bg-[#fdf0e4] p-4 text-left transition hover:border-brick/60"
              >
                <p className="font-serif text-lg text-ink">💛 Pix de valor livre</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                  Não achou nada na lista? Mande o valor que quiser, sem taxa.
                </p>
                <span className="mt-2 inline-block text-xs font-semibold text-brick group-hover:underline">Ver o Pix →</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSheet({ type: 'other' })}
              className="group rounded-2xl border border-ink/12 bg-[#fbf5ec] p-4 text-left transition hover:border-brick/40"
            >
              <p className="font-serif text-lg text-ink">🎁 Outro presente</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                Encontrou algo que não está aqui e quer dar de coração? Conta pra gente.
              </p>
              <span className="mt-2 inline-block text-xs font-semibold text-brick group-hover:underline">Contar qual é →</span>
            </button>
            <button
              type="button"
              onClick={() => setSheet({ type: 'message' })}
              className="group rounded-2xl border border-dashed border-ink/20 bg-cream/60 p-4 text-left transition hover:border-brick/40"
            >
              <p className="font-serif text-lg text-ink">💌 Só um recado</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                Sem presente nenhum, só carinho. A gente vai amar ler (mas só se você quiser).
              </p>
              <span className="mt-2 inline-block text-xs font-semibold text-brick group-hover:underline">Escrever →</span>
            </button>
          </div>

          {deliveryAddress && (
            <section id="endereco" aria-label="Endereço de entrega" className="mt-6 scroll-mt-20">
              <AddressBox
                address={deliveryAddress}
                highlight
                hint="Comprou numa loja? É só mandar entregue aqui. Antes, marque o presente na lista pra ninguém repetir."
                copiedLabel={copiedLabel}
                onCopy={copyText}
              />
            </section>
          )}

          {externalListUrl && (
            <div className="pt-4 text-center">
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
            <MyClaims
              claims={myClaims}
              card={card}
              onConfirm={(t) => void confirmPurchase(t)}
              onUndo={undoClaim}
              onPay={(t) => void retryCard(t)}
            >
              {hasStoreReservation && !deliveryAddress && <AddressBox address={null} copiedLabel={copiedLabel} onCopy={copyText} />}
            </MyClaims>
          )}
        </>
      )}

      {sheet && (
        <ClaimSheet
          key={sheet.type === 'gift' ? `g${sheet.giftId}` : sheet.type}
          sheet={sheet}
          gift={activeGift}
          pix={pix}
          card={card}
          messagePrompt={messagePrompt}
          guestDisplayName={guestDisplayName}
          inviteCode={invite?.code}
          editToken={editToken}
          deliveryAddress={deliveryAddress}
          customGifts={customGifts}
          copiedLabel={copiedLabel}
          onCopy={copyText}
          onClose={() => setSheet(null)}
          onRegistered={(addr) => {
            if (addr) setDeliveryAddress(addr);
            void fetchGifts();
          }}
          onConflict={() => void fetchGifts()}
          onConfirmPurchase={confirmPurchase}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

function GiftCard({ gift: g, onChoose }: { gift: PublicGift; onChoose: () => void }) {
  const pct = g.kind === 'hybrid' ? Math.round((g.claimedSlots / g.totalSlots) * 100) : 0;
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl bg-[#fbf5ec] shadow-[0_10px_24px_-18px_rgb(52_37_31/0.45)] ring-1 ring-ink/10">
      <button type="button" onClick={onChoose} className="relative block aspect-square w-full bg-white" aria-label={`Ver ${g.title}`}>
        {g.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={g.imageUrl} alt={g.title} loading="lazy" decoding="async" className="h-full w-full object-contain p-2" />
        ) : (
          <span className="grid h-full w-full place-items-center bg-[#f3e6d4] text-5xl">{g.emoji || '🎁'}</span>
        )}
      </button>
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <h3 className="line-clamp-3 font-serif text-[1.05rem] leading-snug text-ink sm:text-lg">{g.title}</h3>
        {g.description && <p className="mt-0.5 line-clamp-2 text-[0.72rem] leading-relaxed text-ink-soft">{g.description}</p>}
        <div className="mt-auto pt-2">
          {g.kind === 'hybrid' ? (
            <>
              <p className="text-xs font-semibold text-ink">
                Cotas de {formatCents(g.priceCents)}
              </p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
                <div className="h-full rounded-full bg-brick" style={{ width: `${Math.max(pct, 3)}%` }} />
              </div>
              <p className="mt-1 text-[0.68rem] text-ink/55">
                {g.claimedSlots > 0 ? `faltam ${g.availableSlots} de ${g.totalSlots}` : `${g.totalSlots} cotas · ${formatCents(g.totalValueCents)}`}
              </p>
            </>
          ) : g.kind === 'quota' ? (
            <p className="text-xs font-semibold text-ink">Cota de {formatCents(g.priceCents)}</p>
          ) : (
            <p className="text-xs font-semibold text-ink">
              {g.priceCents > 0 ? `≈ ${formatCents(g.priceCents)} · ` : ''}na loja
            </p>
          )}
          <button
            type="button"
            onClick={onChoose}
            className="mt-2.5 w-full rounded-full bg-brick px-3 py-2 text-xs font-semibold text-cream transition-colors hover:bg-wine"
          >
            Quero dar este
          </button>
        </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Folha de escolha (bottom sheet no celular, modal no computador)     */
/* ------------------------------------------------------------------ */

function ClaimSheet({
  sheet,
  gift,
  pix,
  card,
  messagePrompt,
  guestDisplayName,
  inviteCode,
  editToken,
  deliveryAddress,
  customGifts,
  copiedLabel,
  onCopy,
  onClose,
  onRegistered,
  onConflict,
  onConfirmPurchase,
}: {
  sheet: Sheet;
  gift: PublicGift | null;
  pix: PublicPixInfo | null;
  card: boolean;
  messagePrompt: string;
  guestDisplayName: string | null;
  inviteCode?: string;
  editToken: string | null;
  deliveryAddress: string | null;
  customGifts: string[];
  copiedLabel: string | null;
  onCopy: (text: string, tag: string) => void;
  onClose: () => void;
  onRegistered: (deliveryAddress: string | null) => void;
  onConflict: () => void;
  onConfirmPurchase: (token: string) => Promise<boolean>;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const canFull = gift?.kind === 'hybrid' && gift.fullAvailable && gift.storeLinks.length > 0;
  const [mode, setMode] = useState<'quota' | 'full'>(gift?.kind === 'product' ? 'full' : 'quota');
  const [pay, setPay] = useState<Pay>('pix');
  const [qty, setQty] = useState(1);
  const [freeValue, setFreeValue] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [name, setName] = useState(guestDisplayName ?? '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<Success | null>(null);
  const [purchaseConfirmed, setPurchaseConfirmed] = useState(false);

  useEffect(() => {
    if (guestDisplayName && !name) setName(guestDisplayName);
  }, [guestDisplayName, name]);

  // Trava o scroll do fundo, foco no painel e Esc fecha (só ao abrir)
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (sheet.type === 'gift' && !gift) return null;

  const isStore = gift ? gift.kind === 'product' || (gift.kind === 'hybrid' && mode === 'full') : false;
  const isMessage = sheet.type === 'message';
  const isOther = sheet.type === 'other';
  const maxQty = gift?.kind === 'hybrid' ? Math.max(1, Math.min(MAX_QTY, gift.availableSlots)) : MAX_QTY;
  const amountCents = gift ? (isStore ? 0 : gift.priceCents * qty) : isOther ? 0 : Math.round(parseMoney(freeValue) * 100);
  const cardAllowed = card && !isStore && !isMessage && !isOther;

  async function submit() {
    setError(null);
    const chosenName = name.trim();
    if (chosenName.length < 2) {
      setError('Escreve seu nome rapidinho, pra gente saber de quem veio 🙂');
      return;
    }
    if (isOther && customTitle.trim().length < 2) {
      setError('Conta pra gente qual é o presente 🙂');
      return;
    }
    if (isOther && customUrl.trim() && !/^https?:\/\//i.test(customUrl.trim())) {
      setError('O link precisa começar com http:// ou https:// (ou deixe em branco).');
      return;
    }
    if (isMessage && note.trim().length < 2) {
      setError('Escreva o recado antes de enviar 🙂');
      return;
    }
    const usingCard = pay === 'card' && cardAllowed;
    if (sheet.type === 'free' && usingCard && amountCents < 500) {
      setError('No cartão, o valor mínimo é R$ 5.');
      return;
    }
    if (sheet.type === 'free' && amountCents === 0 && !note.trim()) {
      setError('Informe o valor (ou deixe só um recado) 🙂');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/gifts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          giftId: gift ? gift.id : null,
          quantity: gift && !isStore ? qty : 1,
          mode: gift?.kind === 'hybrid' ? mode : undefined,
          payment: usingCard ? 'card' : 'pix',
          symbolicAmountReais: gift || isOther ? undefined : isMessage ? 0 : amountCents / 100,
          custom: isOther ? { title: customTitle.trim(), url: customUrl.trim() } : undefined,
          note: note.trim() || undefined,
          inviteCode,
          editToken: editToken ?? undefined,
          guestName: chosenName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Não foi possível registrar agora.');
        if (res.status === 409) onConflict();
        return;
      }
      if (data.claimToken) addStoredClaimToken(data.claimToken);
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return; // segue para o Mercado Pago
      }
      if (isOther) {
        setSuccess({ kind: 'custom', name: chosenName, title: customTitle.trim() });
      } else if (data.needsAddress && gift) {
        setSuccess({ kind: 'store', name: chosenName, title: gift.title, token: data.claimToken, expiresAt: data.expiresAt ?? null });
      } else {
        setSuccess({ kind: isMessage || amountCents === 0 ? 'message' : 'pix', name: chosenName });
      }
      onRegistered(data.deliveryAddress ?? null);
    } catch {
      setError('Erro de conexão. Confira a internet e tente novamente.');
    } finally {
      setSubmitting(false);
    }
  }

  const title = gift
    ? gift.title
    : isMessage
      ? 'Deixar um recado'
      : isOther
        ? 'Outro presente, do seu jeito'
        : 'Pix de valor livre';

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <button type="button" aria-label="Fechar" onClick={onClose} className="backdrop-in absolute inset-0 bg-ink/45 backdrop-blur-[2px]" />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="sheet-in relative max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-[#fbf5ec] px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl outline-none sm:max-w-lg sm:rounded-3xl sm:px-7 sm:pt-6"
      >
        <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-ink/15 sm:hidden" aria-hidden="true" />
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full text-lg text-ink/50 hover:bg-ink/5 hover:text-ink"
          aria-label="Fechar"
        >
          ✕
        </button>

        <div className="flex items-center gap-3 pr-9">
          {gift && (
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-ink/10">
              {gift.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={gift.imageUrl} alt="" decoding="async" className="h-full w-full object-contain p-1" />
              ) : (
                <span className="grid h-full w-full place-items-center text-2xl">{gift.emoji || '🎁'}</span>
              )}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-serif text-xl leading-snug text-ink">{title}</h3>
            {gift?.description && <p className="mt-0.5 text-xs text-ink-soft">{gift.description}</p>}
          </div>
        </div>

        {success ? (
          <SuccessView
            success={success}
            deliveryAddress={deliveryAddress}
            copiedLabel={copiedLabel}
            onCopy={onCopy}
            purchaseConfirmed={purchaseConfirmed}
            onConfirmPurchase={async (t) => setPurchaseConfirmed(await onConfirmPurchase(t))}
            onClose={onClose}
          />
        ) : (
          <div className="mt-5 space-y-4">
            {canFull && (
              <div className="grid grid-cols-2 rounded-full bg-ink/5 p-1 text-xs font-semibold" role="tablist">
                {(['quota', 'full'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => {
                      setMode(m);
                      setQty(1);
                      setError(null);
                    }}
                    className={`rounded-full px-3 py-2 transition-colors ${mode === m ? 'bg-cream text-ink shadow-xs' : 'text-ink/60'}`}
                  >
                    {m === 'quota' ? 'Ajudar com cotas' : 'Dar o presente inteiro'}
                  </button>
                ))}
              </div>
            )}

            {/* Presente por conta própria */}
            {isOther && (
              <>
                <p className="text-sm leading-relaxed text-ink-soft">
                  Achou algo que tem a nossa cara e quer dar de coração? Conta pra gente o que é. Assim a gente sabe, e
                  ninguém mais dá o mesmo.
                </p>
                <div>
                  <label htmlFor="custom-title" className="block text-xs font-semibold text-ink">
                    O que você vai dar?
                  </label>
                  <input
                    id="custom-title"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    maxLength={120}
                    placeholder="Ex.: Jogo de taças de vinho"
                    className="field mt-1 py-2.5 text-base"
                  />
                </div>
                <div>
                  <label htmlFor="custom-url" className="block text-xs font-semibold text-ink">
                    Link do produto <span className="font-normal text-ink/50">(opcional)</span>
                  </label>
                  <input
                    id="custom-url"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    inputMode="url"
                    placeholder="https://…"
                    className="field mt-1 py-2.5 text-base"
                  />
                </div>
                {customGifts.length > 0 && (
                  <div className="rounded-xl bg-cream/80 px-4 py-3 text-xs leading-relaxed text-ink/75 ring-1 ring-ink/8">
                    <p className="font-semibold text-ink">Outros convidados já vão dar (fora da lista):</p>
                    <p className="mt-1">{customGifts.join(' · ')}</p>
                  </div>
                )}
                <p className="text-[0.7rem] leading-relaxed text-ink/50">
                  Para ninguém repetir, o nome do presente aparece aqui para os outros convidados (sem o seu nome).
                </p>
                {deliveryAddress && <AddressBox address={deliveryAddress} copiedLabel={copiedLabel} onCopy={onCopy} />}
              </>
            )}

            {/* Cotas / valor livre */}
            {!isStore && !isMessage && !isOther && (
              <>
                {gift ? (
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-cream/80 px-4 py-3 ring-1 ring-ink/8">
                    <div>
                      <p className="text-xs text-ink/60">
                        {qty} cota{qty > 1 ? 's' : ''} de {formatCents(gift.priceCents)}
                      </p>
                      <p className="font-serif text-2xl text-ink tabular-nums">{formatCents(amountCents)}</p>
                      {gift.kind === 'hybrid' && (
                        <p className="text-[0.68rem] text-ink/50">
                          faltam {gift.availableSlots} de {gift.totalSlots} cotas
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StepBtn label="Menos uma cota" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}>
                        −
                      </StepBtn>
                      <span className="w-6 text-center font-semibold tabular-nums">{qty}</span>
                      <StepBtn label="Mais uma cota" disabled={qty >= maxQty} onClick={() => setQty((q) => Math.min(maxQty, q + 1))}>
                        +
                      </StepBtn>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="free-value" className="block text-xs font-semibold text-ink">
                      Valor (R$)
                    </label>
                    <input
                      id="free-value"
                      inputMode="decimal"
                      value={freeValue}
                      onChange={(e) => setFreeValue(e.target.value)}
                      placeholder="Ex.: 100"
                      className="field mt-1 py-2.5 text-base"
                    />
                  </div>
                )}

                {cardAllowed ? (
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Forma de pagamento">
                    <PayOption selected={pay === 'pix'} onClick={() => setPay('pix')} title="Pix" hint="sem taxa · preferido" />
                    <PayOption
                      selected={pay === 'card'}
                      onClick={() => setPay('card')}
                      title="Cartão de crédito"
                      hint="pelo Mercado Pago"
                    />
                  </div>
                ) : null}

                {pay === 'pix' || !cardAllowed ? (
                  pix?.key ? (
                    <PixCopyBox
                      pix={pix}
                      amountReais={amountCents > 0 ? amountCents / 100 : undefined}
                      txid={gift ? `PRESENTE${gift.id}` : 'CARINHONOIVOS'}
                      copiedLabel={copiedLabel}
                      onCopy={onCopy}
                    />
                  ) : (
                    <p className="rounded-xl bg-cream/80 px-4 py-3 text-xs text-ink/70">
                      A chave Pix ainda não foi configurada pelos noivos. Fale com eles 🙂
                    </p>
                  )
                ) : (
                  <p className="rounded-xl bg-cream/80 px-4 py-3 text-xs leading-relaxed text-ink/70">
                    Você vai para o ambiente seguro do Mercado Pago para pagar {amountCents > 0 ? formatCents(amountCents) : ''} no
                    cartão (dá para parcelar). Depois volta para cá automaticamente.
                  </p>
                )}
              </>
            )}

            {/* Comprar na loja */}
            {isStore && gift && (
              <>
                <p className="rounded-2xl bg-cream/80 px-4 py-3 text-xs leading-relaxed text-ink ring-1 ring-ink/8">
                  <strong>Marque aqui antes de comprar</strong>, por favor: assim o presente fica no seu nome e ninguém compra
                  repetido. Depois você tem {HOLD_HOURS}h para confirmar a compra.
                </p>
                {gift.storeLinks.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      {gift.storeLinks.length > 1 ? 'Escolha a loja que preferir' : 'Onde encontrar'}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {gift.storeLinks.map((l) => (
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
                    <p className="mt-1.5 text-[0.7rem] text-ink/50">Os links são referência: pode comprar em outra loja.</p>
                  </div>
                )}
                {deliveryAddress && (
                  <AddressBox address={deliveryAddress} copiedLabel={copiedLabel} onCopy={onCopy} />
                )}
              </>
            )}

            {isMessage && <p className="text-sm leading-relaxed text-ink-soft">{messagePrompt}</p>}

            {/* Nome + recado */}
            <div className="space-y-3">
              {!guestDisplayName && (
                <div>
                  <label htmlFor="claim-name" className="block text-xs font-semibold text-ink">
                    Seu nome
                  </label>
                  <input
                    id="claim-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nome e sobrenome"
                    autoComplete="name"
                    className="field mt-1 py-2.5 text-base"
                  />
                </div>
              )}
              <div>
                <label htmlFor="claim-note" className="block text-xs font-semibold text-ink">
                  {isMessage ? 'Seu recado' : 'Mensagem para os noivos'}{' '}
                  {!isMessage && <span className="font-normal text-ink/50">(opcional, só se quiser)</span>}
                </label>
                <textarea
                  id="claim-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={isMessage ? 5 : 3}
                  placeholder={isMessage ? 'Escreva do seu jeito ♥' : 'Um recadinho, se tiver vontade…'}
                  className="field mt-1 resize-none py-2.5 text-base leading-relaxed"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-brick/10 px-3.5 py-2.5 text-sm font-medium text-wine" role="alert">
                {error}
              </p>
            )}

            <button type="button" disabled={submitting} onClick={submit} className="btn-primary min-h-12 w-full text-sm">
              {submitting
                ? 'Enviando…'
                : isMessage
                  ? 'Enviar recado'
                  : isOther
                    ? 'Registrar meu presente'
                    : isStore
                    ? 'Vou dar este presente: marcar no meu nome'
                    : pay === 'card' && cardAllowed
                      ? `Pagar ${amountCents > 0 ? formatCents(amountCents) : ''} no cartão →`
                      : amountCents === 0
                        ? 'Enviar recado'
                        : 'Já fiz o Pix · avisar os noivos'}
            </button>
            {!isStore && !isMessage && !isOther && (pay === 'pix' || !cardAllowed) && (
              <p className="-mt-2 text-center text-[0.7rem] text-ink/50">
                Copie o código acima, pague no app do seu banco e depois toque no botão.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SuccessView({
  success,
  deliveryAddress,
  copiedLabel,
  onCopy,
  purchaseConfirmed,
  onConfirmPurchase,
  onClose,
}: {
  success: Success;
  deliveryAddress: string | null;
  copiedLabel: string | null;
  onCopy: (text: string, tag: string) => void;
  purchaseConfirmed: boolean;
  onConfirmPurchase: (token: string) => void;
  onClose: () => void;
}) {
  if (success.kind === 'custom') {
    return (
      <div className="mt-5 space-y-3">
        <p className="rounded-xl border border-emerald-800/20 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950">
          Que carinho, {success.name}! Anotamos “{success.title}”. Muito obrigado, de coração ♥
        </p>
        <AddressBox
          address={deliveryAddress}
          highlight
          hint="Se for mandar entregue, é só usar este endereço."
          copiedLabel={copiedLabel}
          onCopy={onCopy}
        />
        <button type="button" onClick={onClose} className="btn-ghost min-h-11 w-full text-sm">
          Voltar para a lista
        </button>
      </div>
    );
  }
  if (success.kind !== 'store') {
    return (
      <div className="mt-6 text-center">
        <p className="font-hand text-4xl text-brick">obrigado, {success.name}!</p>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
          {success.kind === 'message'
            ? 'Seu recado chegou pra gente. Muito obrigado pelo carinho ♥'
            : 'Recebemos o seu aviso. Muito obrigado pelo carinho, de coração ♥'}
        </p>
        <button type="button" onClick={onClose} className="btn-ghost mt-5 min-h-11 px-6 text-sm">
          Voltar para a lista
        </button>
      </div>
    );
  }
  return (
    <div className="mt-5 space-y-3">
      <p className="rounded-xl border border-emerald-800/20 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950">
        Prontinho, {success.name}! “{success.title}” está reservado no seu nome e saiu da lista.
      </p>
      <AddressBox address={deliveryAddress} highlight copiedLabel={copiedLabel} onCopy={onCopy} />
      {purchaseConfirmed ? (
        <p className="rounded-xl bg-cream/80 px-4 py-3 text-sm font-semibold text-emerald-800">Compra confirmada ✓ Obrigado ♥</p>
      ) : (
        <ReservationHelp
          token={success.token}
          expiresAt={success.expiresAt}
          copiedLabel={copiedLabel}
          onCopy={onCopy}
          onConfirm={() => onConfirmPurchase(success.token)}
        />
      )}
      <button type="button" onClick={onClose} className="btn-ghost min-h-11 w-full text-sm">
        Voltar para a lista
      </button>
    </div>
  );
}

function PayOption({ selected, onClick, title, hint }: { selected: boolean; onClick: () => void; title: string; hint: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`rounded-2xl px-3.5 py-2.5 text-left ring-1 transition ${
        selected ? 'bg-cream ring-2 ring-brick' : 'bg-cream/50 ring-ink/12 hover:ring-ink/25'
      }`}
    >
      <span className="block text-sm font-semibold text-ink">{title}</span>
      <span className="block text-[0.7rem] text-ink/55">{hint}</span>
    </button>
  );
}

function StepBtn({
  children,
  label,
  disabled,
  onClick,
}: {
  children: ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid h-10 w-10 place-items-center rounded-full border border-ink/20 bg-cream text-lg text-ink disabled:opacity-30"
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Meus registros                                                      */
/* ------------------------------------------------------------------ */

function MyClaims({
  claims,
  card,
  onConfirm,
  onUndo,
  onPay,
  children,
}: {
  claims: OwnClaim[];
  card: boolean;
  onConfirm: (token: string) => void;
  onUndo: (c: OwnClaim) => void;
  onPay: (token: string) => void;
  children?: ReactNode;
}) {
  return (
    <div className="mt-8 rounded-2xl border border-dashed border-ink/15 bg-cream/50 p-4 text-xs">
      <p className="font-semibold text-ink/70">Registrado por você neste aparelho</p>
      <ul className="mt-2 space-y-2.5">
        {claims.map((c) => (
          <li key={c.claimToken} className="flex items-start justify-between gap-3">
            <span className="text-ink/85">
              {c.isMessage ? '💌 ' : c.isCustom ? '🎁 ' : ''}
              {c.giftTitle}
              {c.isCustom && <span className="block text-[0.7rem] text-ink/55">Presente por conta própria · obrigado ♥</span>}
              {!c.needsAddress && c.giftId !== null ? ` · ${c.quantity} cota${c.quantity > 1 ? 's' : ''}` : ''}
              {c.amountCents > 0 && !c.needsAddress ? ` · ${formatCents(c.amountCents)}` : ''}
              {c.paymentMethod === 'card' && c.status === 'pending' && (
                <span className="block text-[0.7rem] text-amber-800">Cartão: aguardando o pagamento</span>
              )}
              {c.paymentMethod === 'card' && c.status === 'confirmed' && (
                <span className="block text-[0.7rem] font-semibold text-emerald-800">Pago no cartão ✓</span>
              )}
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
              {c.needsAddress && !c.isCustom && c.status === 'confirmed' && (
                <span className="block text-[0.7rem] font-semibold text-emerald-800">Compra confirmada ✓</span>
              )}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {c.paymentMethod === 'card' && c.status === 'pending' && card && (
                <button
                  type="button"
                  onClick={() => onPay(c.claimToken)}
                  className="rounded-full bg-brick px-2.5 py-1 font-semibold text-cream hover:bg-wine"
                >
                  Pagar
                </button>
              )}
              {c.needsAddress && !c.isCustom && c.status !== 'confirmed' && (
                <button
                  type="button"
                  onClick={() => onConfirm(c.claimToken)}
                  className="rounded-full bg-brick px-2.5 py-1 font-semibold text-cream hover:bg-wine"
                >
                  Já comprei
                </button>
              )}
              {c.status !== 'confirmed' || c.isCustom || (c.paymentMethod !== 'card' && !c.needsAddress) ? (
                <button type="button" onClick={() => onUndo(c)} className="text-ink/45 underline hover:text-brick">
                  {(c.needsAddress && !c.isCustom) || c.paymentMethod === 'card' ? 'desistir' : 'desmarcar'}
                </button>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      {children && <div className="mt-3">{children}</div>}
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
    <div className="rounded-xl border border-ink/12 bg-cream/60 p-4 text-left text-sm">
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

function AddressBox({
  address,
  highlight = false,
  hint,
  copiedLabel,
  onCopy,
}: {
  address: string | null;
  highlight?: boolean;
  hint?: string;
  copiedLabel: string | null;
  onCopy: (text: string, tag: string) => void;
}) {
  return (
    <div className={`rounded-xl border p-4 text-left text-sm ${highlight ? 'border-brick/30 bg-[#fdf8f1]' : 'border-ink/12 bg-[#fdf8f1]'}`}>
      <p className="font-semibold text-ink">📦 Endereço para entrega</p>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{hint}</p>}
      {address ? (
        <>
          <p className="mt-2 rounded-lg bg-cream/80 px-3 py-2.5 whitespace-pre-line text-ink ring-1 ring-ink/8 select-all">{address}</p>
          <button
            type="button"
            onClick={() => onCopy(address, 'address')}
            className={`mt-2.5 inline-flex min-h-10 items-center rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              copiedLabel === 'address'
                ? 'bg-emerald-700 text-cream'
                : 'border border-ink/20 text-ink hover:border-brick hover:text-brick'
            }`}
          >
            {copiedLabel === 'address' ? 'Copiado ✓' : 'Copiar endereço'}
          </button>
        </>
      ) : (
        <p className="mt-1.5 text-ink/70">Os noivos ainda vão informar o endereço por aqui. Se preferir, fale direto com eles. 🙂</p>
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
    <div className="rounded-2xl border border-brick/25 bg-[#fdf8f1] p-4 text-xs">
      <p className="text-[0.7rem] font-bold tracking-wider text-brick uppercase">Pix · sem taxa</p>
      {brcode && (
        <button
          type="button"
          onClick={() => onCopy(brcode, tagCode)}
          className="mt-2 w-full rounded-full bg-brick px-4 py-3 text-sm font-semibold text-cream hover:bg-wine"
        >
          {copiedLabel === tagCode
            ? 'Código copiado ✓ agora cole no app do banco'
            : `Copiar Pix Copia e Cola${amountReais ? ` (${formatCents(Math.round(amountReais * 100))})` : ''}`}
        </button>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-ink/55">Ou use a chave ({pix.receiverName})</p>
          <p className="font-mono font-semibold break-all text-ink">{pix.key}</p>
        </div>
        <button
          type="button"
          onClick={() => onCopy(pix.key, tagKey)}
          className="rounded-full border border-ink/20 px-3 py-1 font-semibold text-ink hover:border-brick hover:text-brick"
        >
          {copiedLabel === tagKey ? 'Copiada ✓' : 'Copiar chave'}
        </button>
      </div>
    </div>
  );
}
