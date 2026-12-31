'use client';

import { useActionState, useEffect, useMemo, useState, useTransition, type ChangeEvent, type ReactNode } from 'react';
import type { AdminGiftItem, GiftClaimRecord } from '@/lib/repo';
import {
  confirmGiftClaimAction,
  createGiftAction,
  deleteGiftAction,
  deleteGiftClaimAction,
  moveGiftAction,
  seedSampleGiftAction,
  toggleGiftAction,
  updateGiftAction,
} from './actions';
import { StoreLinksEditor, filledLinks, type EditableLink } from './StoreLinksEditor';

type Kind = 'quota' | 'product' | 'hybrid';
const EMPTY_LINKS: EditableLink[] = [{ label: '', url: '' }];

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}

/** "1.000,50" / "1000.5" / "1.000" → número */
function parseMoney(raw: string): number {
  const t = raw.trim().replace(/[R$\s]/g, '');
  const n = t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  return Number(n) || 0;
}

/** Comprime qualquer foto escolhida no celular/PC para WebP leve antes de enviar. */
async function compressImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 900;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas.toDataURL('image/webp', 0.8);
}

const KIND_OPTIONS: { id: Kind; icon: string; title: string; text: string }[] = [
  {
    id: 'hybrid',
    icon: '🧩',
    title: 'Dividir em cotas',
    text: 'Ex.: cama de R$ 1.000 em 10 cotas de R$ 100. Pode ter link de loja para quem quiser dar inteiro.',
  },
  {
    id: 'quota',
    icon: '✨',
    title: 'Cota livre',
    text: 'Valor fixo, sem limite de cotas. Bom para itens divertidos e para a lua de mel.',
  },
  {
    id: 'product',
    icon: '🎁',
    title: 'Só na loja',
    text: 'A pessoa compra o produto pelo link e manda para o endereço de vocês.',
  },
];

export function GiftAdminManager({
  gifts,
  claims,
  cardEnabled,
}: {
  gifts: AdminGiftItem[];
  claims: GiftClaimRecord[];
  cardEnabled: boolean;
}) {
  const [mutPending, start] = useTransition();
  const [showForm, setShowForm] = useState(gifts.length === 0);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const giftsLink = `${origin}/presentes`;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2 className="font-serif text-2xl text-ink">Lista de presentes</h2>
            <p className="mt-1 text-sm text-ink/60">
              A lista não aparece no site principal. Mande o link só para quem pedir: pela{' '}
              <strong>Central de envios</strong> (com o nome da pessoa) ou o link geral abaixo.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {gifts.length === 0 && (
              <button
                type="button"
                disabled={mutPending}
                onClick={() => start(() => seedSampleGiftAction())}
                className="btn-ghost min-h-10 px-4 text-xs"
              >
                + Exemplo divertido (R$ 50)
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowForm((v) => !v);
                setEditingId(null);
              }}
              className="btn-primary min-h-10 px-5 text-sm"
            >
              {showForm ? 'Fechar formulário' : '+ Novo presente'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-cream/70 px-3 py-2.5 text-xs ring-1 ring-ink/8">
          <span className="font-semibold text-ink/70">Link geral:</span>
          <code className="truncate font-mono text-ink">{giftsLink}</code>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(giftsLink);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
            className="rounded-full border border-ink/15 px-3 py-1 font-semibold text-ink/70 hover:border-brick hover:text-brick"
          >
            {copied ? 'Copiado ✓' : 'Copiar'}
          </button>
          <span className={`ml-auto rounded-full px-2.5 py-1 font-semibold ${cardEnabled ? 'bg-emerald-100 text-emerald-900' : 'bg-ink/8 text-ink/60'}`}>
            {cardEnabled ? '💳 Cartão ativo (Mercado Pago)' : '💳 Cartão desligado'}
          </span>
        </div>
        {!cardEnabled && (
          <p className="mt-2 text-xs text-ink/55">
            Sem cartão, o site mostra só o Pix (e os links de loja).{' '}
            <a href="#cartao" className="font-semibold text-brick underline underline-offset-4">
              Ligar o cartão (Mercado Pago) ↓
            </a>
          </p>
        )}

        {showForm && editingId === null && (
          <div className="mt-5 rounded-2xl border border-dashed border-brick/30 bg-cream/40 p-4 sm:p-5">
            <GiftForm onDone={() => setShowForm(false)} />
          </div>
        )}

        {gifts.length > 0 && (
          <ul className={`mt-6 space-y-3 ${mutPending ? 'opacity-60' : ''}`}>
            {gifts.map((g, i) => (
              <li key={g.id} className="rounded-2xl bg-cream/60 p-3 ring-1 ring-ink/8 sm:p-4">
                <GiftRow
                  gift={g}
                  claims={claims}
                  isFirst={i === 0}
                  isLast={i === gifts.length - 1}
                  editing={editingId === g.id}
                  onEdit={() => {
                    setEditingId(editingId === g.id ? null : g.id);
                    setShowForm(false);
                  }}
                  run={(fn) => start(fn)}
                />
                {editingId === g.id && (
                  <div className="mt-4 border-t border-dashed border-ink/15 pt-4">
                    <GiftForm gift={g} onDone={() => setEditingId(null)} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <ClaimsHistory claims={claims} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Formulário (criar e editar)                                         */
/* ------------------------------------------------------------------ */

function GiftForm({ gift, onDone }: { gift?: AdminGiftItem; onDone?: () => void }) {
  const editing = Boolean(gift);
  const [state, action, pending] = useActionState(editing ? updateGiftAction : createGiftAction, undefined);
  const locked = Boolean(gift && (gift.claimedSlots > 0 || gift.fullTaken));

  const [kind, setKind] = useState<Kind>(gift?.kind ?? 'hybrid');
  const [title, setTitle] = useState(gift?.title ?? '');
  const [description, setDescription] = useState(gift?.description ?? '');
  const [links, setLinks] = useState<EditableLink[]>(gift?.storeLinks.length ? gift.storeLinks : EMPTY_LINKS);
  const [withStore, setWithStore] = useState(Boolean(gift?.storeLinks.length));
  const [imageUrl, setImageUrl] = useState(gift?.imageUrl ?? '');
  const [imageTouched, setImageTouched] = useState(!editing);
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [total, setTotal] = useState(gift?.kind === 'hybrid' ? String(gift.totalValueCents / 100) : '');
  const [count, setCount] = useState(gift?.kind === 'hybrid' ? String(gift.totalSlots) : '10');
  const [quota, setQuota] = useState(gift?.kind === 'quota' ? String(gift.priceCents / 100) : '50');
  const [units, setUnits] = useState(gift?.kind === 'product' ? String(gift.totalSlots) : '1');
  const [approx, setApprox] = useState(gift?.kind === 'product' && gift.priceCents ? String(gift.priceCents / 100) : '');

  useEffect(() => {
    if (!state?.ok) return;
    if (editing) {
      const t = setTimeout(() => onDone?.(), 700);
      return () => clearTimeout(t);
    }
    setTitle('');
    setDescription('');
    setLinks(EMPTY_LINKS);
    setWithStore(false);
    setImageUrl('');
    setTotal('');
    setCount('10');
  }, [state, editing, onDone]);

  // Presente dividido em cotas: valor de cada cota
  const lockedPriceCents = locked && gift && gift.kind !== 'product' ? gift.priceCents : null;
  const totalNum = parseMoney(total);
  const countNum = Math.floor(Number(count) || 0);
  const perQuotaCents =
    lockedPriceCents ?? (totalNum > 0 && countNum > 0 ? Math.ceil((totalNum * 100) / countNum) : 0);
  const effectiveTotalReais = lockedPriceCents !== null ? (lockedPriceCents * countNum) / 100 : totalNum;
  const showLinks = kind === 'product' || (kind === 'hybrid' && withStore);

  async function fetchPreview(firstUrl?: string) {
    const clean = (firstUrl ?? links[0]?.url ?? '').trim();
    if (!/^https?:\/\//i.test(clean) || imageUrl) return;
    setFetchingPreview(true);
    try {
      const res = await fetch(`/api/admin/preview-link?url=${encodeURIComponent(clean)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.imageUrl) {
          setImageUrl(data.imageUrl);
          setImageTouched(true);
        }
        if (!title && data.title) setTitle(data.title);
      }
    } catch {
      /* loja bloqueou o preview: o upload manual continua disponível */
    } finally {
      setFetchingPreview(false);
    }
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setImageUrl(await compressImageToDataUrl(file));
      setImageTouched(true);
    } catch {
      alert('Não foi possível ler essa imagem. Tente outra foto em JPG ou PNG.');
    }
  }

  const idp = gift ? `g${gift.id}-` : 'gnew-';

  return (
    <form action={action} className="space-y-5">
      {gift && <input type="hidden" name="id" value={gift.id} />}
      <input type="hidden" name="kind" value={kind} />
      {imageTouched && <input type="hidden" name="imageUrl" value={imageUrl} />}
      <input type="hidden" name="storeLinks" value={JSON.stringify(showLinks ? filledLinks(links) : [])} />

      {/* 1. Tipo */}
      <fieldset disabled={locked}>
        <legend className="field-label text-xs">
          {editing ? 'Tipo' : '1. Como as pessoas podem dar esse presente?'}
          {locked && <span className="ml-1 font-normal text-ink/50">(travado: já tem contribuições)</span>}
        </legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-3">
          {KIND_OPTIONS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setKind(k.id)}
              aria-pressed={kind === k.id}
              className={`rounded-xl px-3.5 py-3 text-left text-xs ring-1 transition ${
                kind === k.id ? 'bg-paper ring-2 ring-brick' : 'bg-cream/60 ring-ink/10 hover:ring-ink/25'
              } disabled:opacity-60`}
            >
              <span className="block text-sm font-semibold text-ink">
                {k.icon} {k.title}
              </span>
              <span className="mt-0.5 block leading-snug text-ink/60">{k.text}</span>
            </button>
          ))}
        </div>
      </fieldset>

      {/* 2. Foto + textos */}
      <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
        <div>
          <span className="field-label text-xs">Foto (importante!)</span>
          <label className="group relative flex aspect-square cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-ink/20 bg-white text-center transition-colors hover:border-brick">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="Prévia da foto" className="h-full w-full object-contain" />
            ) : (
              <span className="px-3 text-xs leading-snug text-ink/55 group-hover:text-brick">
                {fetchingPreview ? 'Buscando foto…' : '📷 Toque para enviar uma foto do celular ou do computador'}
              </span>
            )}
            <input type="file" accept="image/*" onChange={handleFileSelect} className="sr-only" />
          </label>
          <div className="mt-1.5 flex justify-between text-[0.7rem]">
            {imageUrl ? (
              <button
                type="button"
                onClick={() => {
                  setImageUrl('');
                  setImageTouched(true);
                }}
                className="text-ink/50 underline hover:text-brick"
              >
                remover foto
              </button>
            ) : (
              <span />
            )}
            {showLinks && links[0]?.url && !imageUrl && (
              <button type="button" onClick={() => fetchPreview()} className="font-semibold text-brick">
                puxar da loja
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor={`${idp}title`} className="field-label text-xs">
              Nome do presente
            </label>
            <input
              id={`${idp}title`}
              name="title"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === 'quota' ? 'Ex.: Jantar na lua de mel' : 'Ex.: Cama box casal'}
              className="field py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor={`${idp}desc`} className="field-label text-xs">
              Descrição curta (opcional)
            </label>
            <input
              id={`${idp}desc`}
              name="description"
              maxLength={250}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={kind === 'quota' ? 'Ex.: Um brinde a nós dois em Portugal 🍷' : 'Ex.: Modelo similar serve!'}
              className="field py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor={`${idp}img`} className="field-label text-xs">
              Ou cole o link de uma imagem (opcional)
            </label>
            <input
              id={`${idp}img`}
              value={imageUrl.startsWith('data:') || imageUrl.startsWith('/api/gifts/image/') ? '' : imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setImageTouched(true);
              }}
              placeholder="https://…"
              className="field py-2 text-xs"
            />
          </div>
        </div>
      </div>

      {/* 3. Valores */}
      {kind === 'hybrid' && (
        <div className="rounded-xl bg-paper/70 p-4 ring-1 ring-ink/8">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-40">
              <label htmlFor={`${idp}total`} className="field-label text-xs">
                Valor total (R$)
              </label>
              <input
                id={`${idp}total`}
                inputMode="decimal"
                value={lockedPriceCents !== null ? String(effectiveTotalReais) : total}
                onChange={(e) => setTotal(e.target.value)}
                disabled={lockedPriceCents !== null}
                placeholder="Ex.: 1000"
                required
                className="field py-2.5 text-sm"
              />
            </div>
            <div className="w-32">
              <label htmlFor={`${idp}count`} className="field-label text-xs">
                Em quantas cotas?
              </label>
              <input
                id={`${idp}count`}
                name="quotaCount"
                type="number"
                min={locked && gift ? Math.max(1, gift.claimedSlots) : 1}
                max={200}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                required
                className="field py-2.5 text-sm"
              />
            </div>
            <div className="flex gap-1.5 pb-1">
              {[5, 10, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCount(String(n))}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${
                    countNum === n ? 'bg-brick text-cream ring-brick' : 'text-ink/70 ring-ink/15 hover:ring-brick'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          <input type="hidden" name="totalReais" value={String(effectiveTotalReais)} />
          <p className="mt-3 text-sm text-ink">
            {perQuotaCents > 0 && countNum > 0 ? (
              <>
                = <strong>{countNum} cotas de {formatCents(perQuotaCents)}</strong>
                {perQuotaCents * countNum !== Math.round(effectiveTotalReais * 100) && (
                  <span className="text-xs text-ink/55"> (somam {formatCents(perQuotaCents * countNum)})</span>
                )}
              </>
            ) : (
              <span className="text-ink/50">Preencha o valor total e o número de cotas.</span>
            )}
          </p>
          {lockedPriceCents !== null && (
            <p className="mt-1 text-xs text-ink/55">
              Já existem cotas dadas, então o valor de cada cota fica fixo. Você ainda pode mudar o número de cotas
              (mínimo {gift?.claimedSlots}).
            </p>
          )}
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              checked={withStore}
              onChange={(e) => setWithStore(e.target.checked)}
              disabled={gift?.fullTaken}
              className="mt-0.5 h-4 w-4 accent-brick"
            />
            <span>
              <span className="font-semibold text-ink">Também dá para comprar inteiro na loja</span>
              <span className="block text-xs text-ink/55">
                Mostra os links para quem preferir dar o produto. Quando alguém compra inteiro, o item sai da lista.
              </span>
            </span>
          </label>
        </div>
      )}

      {kind === 'quota' && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl bg-paper/70 p-4 ring-1 ring-ink/8">
          <div className="w-40">
            <label htmlFor={`${idp}quota`} className="field-label text-xs">
              Valor da cota (R$)
            </label>
            <input
              id={`${idp}quota`}
              name="quotaReais"
              inputMode="decimal"
              value={quota}
              onChange={(e) => setQuota(e.target.value)}
              disabled={lockedPriceCents !== null}
              required
              className="field py-2.5 text-sm"
            />
            {lockedPriceCents !== null && <input type="hidden" name="quotaReais" value={String(lockedPriceCents / 100)} />}
          </div>
          <p className="pb-2 text-xs text-ink/55">Sem limite: quantas pessoas quiserem podem dar essa cota.</p>
        </div>
      )}

      {showLinks && (
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="field-label text-xs">
              Links do produto nas lojas{kind === 'product' ? '' : ' (opcional)'} · o primeiro é usado para puxar a foto
            </span>
          </div>
          <StoreLinksEditor links={links} onChange={setLinks} onUrlBlur={(u) => fetchPreview(u)} />
        </div>
      )}

      {kind === 'product' && (
        <div className="flex flex-wrap gap-3">
          <div className="w-40">
            <label htmlFor={`${idp}approx`} className="field-label text-xs">
              Valor aprox. R$ (opcional)
            </label>
            <input
              id={`${idp}approx`}
              name="totalReais"
              inputMode="decimal"
              value={approx}
              onChange={(e) => setApprox(e.target.value)}
              placeholder="Ex.: 180"
              className="field py-2.5 text-sm"
            />
          </div>
          <div className="w-28">
            <label htmlFor={`${idp}units`} className="field-label text-xs">
              Unidades
            </label>
            <input
              id={`${idp}units`}
              name="units"
              type="number"
              min={locked && gift ? Math.max(1, gift.claimedSlots) : 1}
              max={50}
              value={units}
              onChange={(e) => setUnits(e.target.value)}
              className="field py-2.5 text-sm"
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary min-h-[2.85rem] px-6 text-sm" disabled={pending}>
          {pending ? 'Salvando…' : editing ? 'Salvar alterações' : 'Adicionar presente'}
        </button>
        {editing && (
          <button type="button" onClick={onDone} className="text-sm text-ink/55 underline">
            cancelar
          </button>
        )}
        {state?.error && <p className="field-error w-full">{state.error}</p>}
        {state?.ok && <p className="text-sm font-medium text-emerald-800">{state.ok}</p>}
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Item da lista                                                       */
/* ------------------------------------------------------------------ */

function GiftRow({
  gift: g,
  claims,
  isFirst,
  isLast,
  editing,
  onEdit,
  run,
}: {
  gift: AdminGiftItem;
  claims: GiftClaimRecord[];
  isFirst: boolean;
  isLast: boolean;
  editing: boolean;
  onEdit: () => void;
  run: (fn: () => Promise<void>) => void;
}) {
  const mine = claims.filter((c) => c.giftId === g.id && c.status !== 'expired');
  const raisedCents = mine.filter((c) => c.status === 'confirmed').reduce((s, c) => s + c.amountCents, 0);
  const full = mine.find((c) => c.mode === 'full');
  const pct = g.kind === 'hybrid' ? Math.min(100, Math.round((g.claimedSlots / g.totalSlots) * 100)) : 0;

  return (
    <div className="flex flex-wrap items-start gap-3 sm:flex-nowrap">
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-ink/10">
        {g.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={g.imageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-contain" />
        ) : (
          <span className="grid h-full w-full place-items-center text-2xl" title="Sem foto">
            {g.emoji || '🎁'}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 font-semibold text-ink">
          <span>{g.title}</span>
          {!g.active && <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[0.7rem] text-ink/60">oculto</span>}
          {g.exhausted && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[0.7rem] text-emerald-900">
              completo · fora da lista
            </span>
          )}
          {!g.imageUrl && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[0.7rem] text-amber-900">sem foto</span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-ink/60">
          {g.kind === 'quota' && `✨ Cota livre de ${formatCents(g.priceCents)} · ${g.claimedSlots} dada(s)`}
          {g.kind === 'product' &&
            `🎁 Na loja${g.priceCents ? ` · ≈ ${formatCents(g.priceCents)}` : ''} · ${g.claimedSlots}/${g.totalSlots} reservado(s)`}
          {g.kind === 'hybrid' &&
            `🧩 ${formatCents(g.totalValueCents)} em ${g.totalSlots} cotas de ${formatCents(g.priceCents)}${
              g.storeLinks.length ? ` · ${g.storeLinks.length} loja(s)` : ''
            }`}
          {raisedCents > 0 && <> · <strong className="text-ink">{formatCents(raisedCents)} confirmados</strong></>}
        </p>
        {g.kind === 'hybrid' && (
          <div className="mt-2 flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-brick" style={{ width: `${pct}%` }} />
            </div>
            <span className="shrink-0 text-[0.7rem] font-semibold text-ink/60 tabular-nums">
              {g.claimedSlots}/{g.totalSlots}
            </span>
          </div>
        )}
        {full && (
          <p className="mt-1 text-xs text-wine">
            {full.status === 'confirmed' ? '✓ Comprado inteiro' : '⏳ Reservado inteiro'} por {full.guestName}
          </p>
        )}
        {g.description && <p className="mt-1 truncate text-xs text-ink/50">{g.description}</p>}
      </div>

      <div className="flex w-full shrink-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-col sm:items-end">
        <div className="flex gap-1">
          <IconBtn label="Subir" disabled={isFirst} onClick={() => run(() => moveGiftAction(g.id, -1))}>
            ↑
          </IconBtn>
          <IconBtn label="Descer" disabled={isLast} onClick={() => run(() => moveGiftAction(g.id, 1))}>
            ↓
          </IconBtn>
        </div>
        <div className="flex gap-1.5">
          <SmallBtn onClick={onEdit} active={editing}>
            {editing ? 'Fechar' : 'Editar'}
          </SmallBtn>
          <SmallBtn onClick={() => run(() => toggleGiftAction(g.id, !g.active))}>
            {g.active ? 'Ocultar' : 'Mostrar'}
          </SmallBtn>
          <button
            type="button"
            onClick={() =>
              window.confirm(`Excluir "${g.title}"? Os registros de quem deu esse presente também somem.`) &&
              run(() => deleteGiftAction(g.id))
            }
            className="rounded-full px-2 py-1 text-sm text-ink/40 hover:text-brick"
            aria-label={`Excluir ${g.title}`}
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  children,
  label,
  disabled,
  onClick,
}: {
  children: ReactNode;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-full border border-ink/15 text-sm text-ink/70 hover:border-brick hover:text-brick disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function SmallBtn({ children, onClick, active }: { children: ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
        active ? 'border-brick bg-brick text-cream' : 'border-ink/15 text-ink/70 hover:border-brick hover:text-brick'
      }`}
    >
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Histórico                                                           */
/* ------------------------------------------------------------------ */

type ClaimFilter = 'all' | 'pending' | 'messages';

function ClaimsHistory({ claims }: { claims: GiftClaimRecord[] }) {
  const [filter, setFilter] = useState<ClaimFilter>('all');
  const [showFailed, setShowFailed] = useState(false);
  const [mutPending, start] = useTransition();

  const failedCard = claims.filter((c) => c.paymentMethod === 'card' && c.status === 'expired');
  const visible = useMemo(() => {
    let list = showFailed ? claims : claims.filter((c) => !(c.paymentMethod === 'card' && c.status === 'expired'));
    if (filter === 'pending') list = list.filter((c) => c.status === 'pending');
    if (filter === 'messages') list = list.filter((c) => c.note);
    return list;
  }, [claims, filter, showFailed]);

  const confirmed = claims.filter((c) => c.status === 'confirmed');
  const pixCents = confirmed.filter((c) => c.paymentMethod === 'pix').reduce((s, c) => s + c.amountCents, 0);
  const cardCents = confirmed.filter((c) => c.paymentMethod === 'card').reduce((s, c) => s + c.amountCents, 0);
  const messages = claims.filter((c) => c.note).length;

  return (
    <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif text-2xl text-ink">Quem presenteou &amp; recados</h3>
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {pixCents > 0 && (
            <span className="rounded-full bg-brick/10 px-3 py-1 text-brick" title="O convidado avisou que fez o Pix: confira no extrato">
              Pix avisados: {formatCents(pixCents)}
            </span>
          )}
          {cardCents > 0 && (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-900">
              Cartão aprovado: {formatCents(cardCents)}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        {(
          [
            ['all', `Todos (${claims.length - failedCard.length})`],
            ['pending', 'Aguardando'],
            ['messages', `Com recado (${messages})`],
          ] as [ClaimFilter, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`rounded-full px-3 py-1.5 font-semibold ring-1 ${
              filter === id ? 'bg-ink text-cream ring-ink' : 'text-ink/70 ring-ink/15 hover:ring-ink/30'
            }`}
          >
            {label}
          </button>
        ))}
        {failedCard.length > 0 && (
          <label className="ml-auto flex items-center gap-1.5 text-ink/55">
            <input type="checkbox" checked={showFailed} onChange={(e) => setShowFailed(e.target.checked)} className="accent-brick" />
            mostrar {failedCard.length} tentativa(s) de cartão não concluída(s)
          </label>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-ink/15 py-8 text-center text-sm text-ink/50">
          {claims.length === 0
            ? 'Quando alguém der uma cota, reservar um produto ou deixar um recado, aparece aqui.'
            : 'Nada nesse filtro.'}
        </p>
      ) : (
        <ul className={`mt-4 divide-y divide-ink/8 ${mutPending ? 'opacity-60' : ''}`}>
          {visible.map((c) => {
            const isStore = c.giftKind === 'product' || c.mode === 'full';
            const isMessage = c.giftKind === 'symbolic_pix' && c.amountCents === 0;
            const canMark = c.status !== 'confirmed' && (isStore || c.paymentMethod === 'card');
            return (
              <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">
                    {c.guestName}
                    {c.inviteLabel && c.inviteLabel !== c.guestName && (
                      <span className="ml-1.5 text-xs font-normal text-ink/55">(convite: {c.inviteLabel})</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-wine">
                    {c.giftKind === 'custom' ? (
                      <>
                        💝 Vai dar por conta própria: {c.customTitle}
                        {c.customUrl && (
                          <a
                            href={c.customUrl}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                            className="ml-1.5 text-xs font-semibold text-brick underline underline-offset-4"
                          >
                            ver link ↗
                          </a>
                        )}
                      </>
                    ) : isMessage
                      ? '💌 Deixou um recado'
                      : c.giftKind === 'symbolic_pix'
                        ? '💛 Presente em dinheiro (valor livre)'
                        : isStore
                          ? `🎁 Vai comprar na loja: ${c.giftTitle}`
                          : `✨ ${c.quantity} cota${c.quantity > 1 ? 's' : ''}: ${c.giftTitle}`}
                    {c.amountCents > 0 && <strong className="ml-1.5 text-ink">({formatCents(c.amountCents)})</strong>}
                  </p>
                  <ClaimStatusLine claim={c} isStore={isStore} />
                  {c.note && (
                    <p className="mt-1.5 max-w-xl rounded-lg bg-paper/80 px-3 py-2 text-sm whitespace-pre-line text-ink/80 italic">
                      “{c.note}”
                    </p>
                  )}
                  <p className="mt-1 text-xs text-ink/40">
                    {new Date(c.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {canMark && (
                    <button
                      type="button"
                      onClick={() =>
                        (c.paymentMethod !== 'card' ||
                          window.confirm('Marcar como pago? Faça isso só se o pagamento aparecer no painel do Mercado Pago.')) &&
                        start(async () => {
                          const res = await confirmGiftClaimAction(c.id);
                          if (res?.error) alert(res.error);
                        })
                      }
                      className="rounded-full border border-ink/15 px-3 py-1 text-xs font-semibold text-ink/70 hover:border-brick hover:text-brick"
                    >
                      {c.paymentMethod === 'card' ? 'Marcar pago' : 'Marcar comprado'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      window.confirm(`Excluir este registro de ${c.guestName}? (libera a cota/produto)`) &&
                      start(() => deleteGiftClaimAction(c.id))
                    }
                    className="rounded-full p-2 text-ink/35 hover:bg-brick/10 hover:text-brick"
                    aria-label="Excluir registro"
                  >
                    ✕
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ClaimStatusLine({ claim: c, isStore }: { claim: GiftClaimRecord; isStore: boolean }) {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  if (c.paymentMethod === 'card') {
    if (c.status === 'confirmed')
      return (
        <p className="mt-1 text-xs font-semibold text-emerald-800">
          💳 Cartão · pago ✓{c.paymentRef ? ` (Mercado Pago #${c.paymentRef})` : ''}
        </p>
      );
    if (c.status === 'pending' && c.expiresAt)
      return <p className="mt-1 text-xs font-semibold text-amber-800">💳 Cartão · aguardando pagamento (até {fmt(c.expiresAt)})</p>;
    return <p className="mt-1 text-xs font-semibold text-ink/45">💳 Cartão · pagamento não concluído</p>;
  }
  if (c.paymentMethod === 'pix') {
    return <p className="mt-1 text-xs text-ink/55">Pix · a pessoa avisou que fez (confira no extrato)</p>;
  }
  if (!isStore) return null;
  if (c.status === 'confirmed') return <p className="mt-1 text-xs font-semibold text-emerald-800">✓ Confirmou que comprou</p>;
  if (c.status === 'pending' && c.expiresAt)
    return (
      <p className="mt-1 text-xs font-semibold text-amber-800">⏳ Reservado, esperando “já comprei” · expira {fmt(c.expiresAt)}</p>
    );
  return <p className="mt-1 text-xs font-semibold text-ink/50">⌛ Reserva expirou sem confirmação: o item voltou para a lista</p>;
}
