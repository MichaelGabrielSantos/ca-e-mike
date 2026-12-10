'use client';

import { useActionState, useEffect, useRef, useState, useTransition, type ChangeEvent } from 'react';
import type { GiftClaimRecord, GiftItemRecord } from '@/lib/repo';
import { formatBRL } from '@/lib/rsvp';
import {
  confirmGiftClaimAction,
  createGiftAction,
  deleteGiftAction,
  deleteGiftClaimAction,
  seedSampleGiftAction,
  toggleGiftAction,
  updateGiftLinksAction,
} from './actions';
import { StoreLinksEditor, filledLinks, type EditableLink } from './StoreLinksEditor';

type Kind = 'quota' | 'product' | 'hybrid';
const EMPTY_LINKS: EditableLink[] = [{ label: '', url: '' }];

function formatCents(cents: number): string {
  const reais = cents / 100;
  if (Number.isInteger(reais)) return formatBRL(reais);
  return reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Comprime qualquer foto escolhida no celular/PC para WebP leve (~45 KB) antes de enviar. */
async function compressImageToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 680;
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
  return canvas.toDataURL('image/webp', 0.82);
}

export function GiftAdminManager({
  gifts,
  claims,
}: {
  gifts: GiftItemRecord[];
  claims: GiftClaimRecord[];
}) {
  const [state, action, pending] = useActionState(createGiftAction, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<Kind>('quota');
  const [title, setTitle] = useState('');
  const [links, setLinks] = useState<EditableLink[]>(EMPTY_LINKS);
  const [quotaPrice, setQuotaPrice] = useState('100');
  const [imageUrl, setImageUrl] = useState('');
  const [fetchingPreview, setFetchingPreview] = useState(false);
  const [slots, setSlots] = useState('1');
  const [price, setPrice] = useState('50');
  const [mutPending, start] = useTransition();

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      setTitle('');
      setLinks(EMPTY_LINKS);
      setImageUrl('');
      if (kind === 'quota') {
        setPrice('50');
      } else {
        setSlots('1');
        setPrice('');
        setQuotaPrice('100');
      }
    }
  }, [state, kind]);

  async function handleProductUrlBlur(firstUrl?: string) {
    const clean = (firstUrl ?? links[0]?.url ?? '').trim();
    if (!/^https?:\/\//i.test(clean) || imageUrl) return;
    setFetchingPreview(true);
    try {
      const res = await fetch(`/api/admin/preview-link?url=${encodeURIComponent(clean)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.imageUrl) setImageUrl(data.imageUrl);
        if (!title && data.title) setTitle(data.title);
      }
    } catch {
      /* caso a loja bloqueie preview automático, o upload manual continua disponível */
    } finally {
      setFetchingPreview(false);
    }
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setImageUrl(dataUrl);
    } catch {
      alert('Não foi possível ler essa imagem. Tente outra foto em JPG ou PNG.');
    }
  }

  const totalPixReceivedCents = claims.reduce((acc, c) => acc + (c.giftKind !== 'product' ? c.amountCents : 0), 0);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl text-ink">Lista de Presentes &amp; Cotas com Foto</h2>
            <p className="mt-1 text-sm text-ink/60">
              Cadastre cotas divertidas via Pix (com foto!) ou cole o link de um produto da loja (puxamos a foto automaticamente do link, ou você pode enviar uma imagem do seu aparelho).
            </p>
            <p className="mt-1 text-sm text-ink/60">
              A lista não aparece no site principal. Envie o link <strong className="font-mono text-ink">/presentes</strong> (ex.:
              {' '}seusite.com/presentes) só para quem pedir — com <span className="font-mono">?convite=codigo</span> o nome já vem preenchido.
            </p>
          </div>
          {gifts.length === 0 && (
            <button
              type="button"
              disabled={mutPending}
              onClick={() => start(() => seedSampleGiftAction())}
              className="btn-ghost min-h-10 px-4 text-xs"
            >
              + Adicionar exemplo da Coberta (R$ 50)
            </button>
          )}
        </div>

        {/* Seletor do tipo de presente */}
        <div className="mt-5 inline-flex rounded-full bg-ink/5 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setKind('quota');
              setPrice('50');
            }}
            className={`rounded-full px-4 py-2 transition-colors ${
              kind === 'quota' ? 'bg-cream text-ink shadow-xs' : 'text-ink/60 hover:text-ink'
            }`}
          >
            ✨ Presente em Cotas (Pix)
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('product');
              setSlots('1');
              setPrice('');
            }}
            className={`rounded-full px-4 py-2 transition-colors ${
              kind === 'product' ? 'bg-cream text-ink shadow-xs' : 'text-ink/60 hover:text-ink'
            }`}
          >
            🎁 Produto por Link de Loja
          </button>
          <button
            type="button"
            onClick={() => {
              setKind('hybrid');
              setPrice('');
              setQuotaPrice('100');
            }}
            className={`rounded-full px-4 py-2 transition-colors ${
              kind === 'hybrid' ? 'bg-cream text-ink shadow-xs' : 'text-ink/60 hover:text-ink'
            }`}
          >
            🧩 Produto caro: Cotas + Lojas
          </button>
        </div>
        {kind === 'hybrid' && (
          <p className="mt-2 text-xs text-ink/60">
            O convidado pode ajudar com cotas via Pix <strong>ou</strong> comprar o item inteiro em uma das lojas
            (mesmo que já tenha cotas). Quando alguém marca que vai comprar inteiro, ou quando as cotas completam,
            o item sai da lista do site — vocês continuam vendo tudo aqui.
          </p>
        )}

        <form ref={formRef} action={action} className="mt-4 space-y-4">
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="imageUrl" value={imageUrl} />

          <input type="hidden" name="storeLinks" value={JSON.stringify(filledLinks(links))} />
          {kind !== 'quota' && (
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="field-label text-xs">
                  1. Links do produto nas lojas (o primeiro é usado para puxar foto e título)
                </span>
                <button
                  type="button"
                  onClick={() => handleProductUrlBlur()}
                  disabled={fetchingPreview || !links[0]?.url}
                  className="btn-ghost min-h-9 shrink-0 px-3 text-xs"
                >
                  {fetchingPreview ? 'Buscando foto...' : 'Puxar foto'}
                </button>
              </div>
              <StoreLinksEditor links={links} onChange={setLinks} onUrlBlur={(u) => handleProductUrlBlur(u)} />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
            {/* Preview / Upload de foto */}
            <div>
              <span className="field-label text-xs">Foto do card</span>
              <label className="group relative flex aspect-[4/3] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-ink/20 bg-cream/70 text-center transition-colors hover:border-brick">
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={imageUrl} alt="Preview" className="h-full w-full object-cover" />
                ) : (
                  <span className="px-2 text-xs text-ink/55 group-hover:text-brick">
                    {fetchingPreview ? 'Carregando...' : '📷 Enviar foto'}
                  </span>
                )}
                <input type="file" accept="image/*" onChange={handleFileSelect} className="sr-only" />
              </label>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="mt-1 block w-full text-center text-[0.7rem] text-ink/50 underline hover:text-brick"
                >
                  remover foto
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="g-title" className="field-label text-xs">
                  Nome do presente
                </label>
                <input
                  id="g-title"
                  name="title"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    kind === 'quota'
                      ? 'Ex.: Coberta para o noivo dormir sempre coberto de razão'
                      : 'Ex.: Jogo de taças de vinho'
                  }
                  className="field py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="g-desc" className="field-label text-xs">
                  Descrição bem-humorada ou observação (opcional)
                </label>
                <input
                  id="g-desc"
                  name="description"
                  maxLength={250}
                  placeholder={
                    kind === 'quota'
                      ? 'Ex.: Item raríssimo, mas a gente não perde a esperança!'
                      : 'Ex.: Cor transparente ou similar'
                  }
                  className="field py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="g-img-url" className="field-label text-xs">
                  Ou cole o link de uma imagem da internet (opcional)
                </label>
                <input
                  id="g-img-url"
                  value={imageUrl.startsWith('data:') ? '' : imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... (ou clique no quadro ao lado para enviar do celular/PC)"
                  className="field py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {kind === 'quota' ? (
            <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
              <div className="w-48">
                <label htmlFor="g-price" className="field-label text-xs">
                  Valor da cota (R$)
                </label>
                <input
                  id="g-price"
                  name="priceReais"
                  type="number"
                  min={1}
                  step="any"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="field py-2.5 text-sm"
                />
              </div>
              <button className="btn-primary min-h-[2.85rem] px-6 text-sm" disabled={pending}>
                {pending ? 'Adicionando...' : 'Adicionar presente em cota'}
              </button>
            </div>
          ) : kind === 'hybrid' ? (
            <HybridPriceFields
              total={price}
              quota={quotaPrice}
              onTotal={setPrice}
              onQuota={setQuotaPrice}
              pending={pending}
            />
          ) : (
            <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
              <div className="flex gap-3">
                <div className="w-40">
                  <label htmlFor="g-pprice" className="field-label text-xs">
                    Valor aprox. R$ (opcional)
                  </label>
                  <input
                    id="g-pprice"
                    name="priceReais"
                    type="number"
                    min={0}
                    step="any"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="Ex.: 180"
                    className="field py-2.5 text-sm"
                  />
                </div>
                <div className="w-28">
                  <label htmlFor="g-pslots" className="field-label text-xs">
                    Unidades
                  </label>
                  <input
                    id="g-pslots"
                    name="totalSlots"
                    type="number"
                    min={1}
                    max={50}
                    value={slots}
                    onChange={(e) => setSlots(e.target.value)}
                    className="field py-2.5 text-sm"
                  />
                </div>
              </div>
              <button className="btn-primary min-h-[2.85rem] px-6 text-sm" disabled={pending}>
                {pending ? 'Salvando...' : 'Adicionar produto'}
              </button>
            </div>
          )}

          {state?.error && <p className="field-error">{state.error}</p>}
          {state?.ok && <p className="text-sm font-medium text-emerald-800">{state.ok}</p>}
        </form>

        {/* Itens cadastrados */}
        {gifts.length > 0 && (
          <ul className={`mt-6 divide-y divide-ink/8 ${mutPending ? 'opacity-60' : ''}`}>
            {gifts.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg border border-ink/10 bg-paper">
                    {g.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={g.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-xl">
                        {g.emoji || (g.kind === 'quota' ? '✨' : '🎁')}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      <span>{g.title}</span>
                      <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink/70">
                        {g.kind === 'quota'
                          ? `Cota: ${formatCents(g.priceCents)} (${g.claimedSlots} recebida${g.claimedSlots !== 1 ? 's' : ''})`
                          : g.kind === 'hybrid'
                            ? hybridAdminBadge(g, claims)
                            : `${g.claimedSlots}/${g.totalSlots} reservado${g.availableSlots <= 0 ? ' — fora da lista' : ''}`}
                      </span>
                      {!g.active && (
                        <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs text-ink/55">oculto</span>
                      )}
                    </p>
                    {g.description && <p className="truncate text-xs text-ink/55">{g.description}</p>}
                    {g.kind !== 'quota' && <GiftLinksInline giftId={g.id} links={g.storeLinks} />}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => start(() => toggleGiftAction(g.id, !g.active))}
                    className="rounded-full border border-ink/15 px-3 py-1 text-xs font-semibold text-ink/70 hover:border-brick hover:text-brick"
                  >
                    {g.active ? 'Ocultar' : 'Mostrar'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      window.confirm(`Excluir o presente "${g.title}" e seus registros?`) &&
                      start(() => deleteGiftAction(g.id))
                    }
                    className="rounded-full px-2 py-1 text-sm text-ink/40 hover:text-brick"
                    aria-label={`Excluir ${g.title}`}
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Histórico de quem escolheu cada presente / cota / Pix simbólico */}
      <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif text-2xl text-ink">
            Presentes &amp; Mimos Confirmados <span className="text-ink/40">({claims.length})</span>
          </h3>
          {totalPixReceivedCents > 0 && (
            <span className="rounded-full bg-brick/10 px-3 py-1 text-xs font-bold text-brick">
              Cotas/Pix declarados: {formatCents(totalPixReceivedCents)}
            </span>
          )}
        </div>

        {claims.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-ink/15 py-8 text-center text-sm text-ink/50">
            Assim que algum convidado confirmar uma cota, produto ou Pix simbólico, aparece aqui com o nome e o recadinho!
          </p>
        ) : (
          <ul className={`mt-4 divide-y divide-ink/8 ${mutPending ? 'opacity-60' : ''}`}>
            {claims.map((c) => (
              <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3.5">
                <div>
                  <p className="font-semibold text-ink">
                    {c.guestName}
                    {c.inviteLabel && c.inviteLabel !== c.guestName && (
                      <span className="ml-1.5 text-xs font-normal text-ink/55">(convite: {c.inviteLabel})</span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-wine">
                    {c.giftKind === 'symbolic_pix'
                      ? '☕ Pix simbólico livre'
                      : c.giftKind === 'quota' || (c.giftKind === 'hybrid' && c.mode !== 'full')
                        ? `✨ ${c.quantity} cota${c.quantity > 1 ? 's' : ''} — ${c.giftTitle}`
                        : c.giftKind === 'hybrid'
                          ? `🧩 Vai comprar inteiro na loja — ${c.giftTitle}`
                          : `🎁 Produto reservado — ${c.giftTitle}`}
                    {c.amountCents > 0 && (
                      <strong className="ml-1.5 text-ink">({formatCents(c.amountCents)})</strong>
                    )}
                  </p>
                  {(c.giftKind === 'product' || c.mode === 'full') && <ClaimStatusBadge claim={c} />}
                  {c.note && <p className="mt-1 text-sm text-ink/70 italic">“{c.note}”</p>}
                  <p className="mt-1 text-xs text-ink/40">
                    {new Date(c.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                {(c.giftKind === 'product' || c.mode === 'full') && c.status !== 'confirmed' && (
                  <button
                    type="button"
                    onClick={() =>
                      start(async () => {
                        const res = await confirmGiftClaimAction(c.id);
                        if (res?.error) alert(res.error);
                      })
                    }
                    className="rounded-full border border-ink/15 px-3 py-1 text-xs font-semibold text-ink/70 hover:border-brick hover:text-brick"
                  >
                    Marcar comprado
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    window.confirm(`Liberar/excluir este registro de ${c.guestName}?`) &&
                    start(() => deleteGiftClaimAction(c.id))
                  }
                  className="rounded-full p-2 text-ink/35 hover:bg-brick/10 hover:text-brick"
                  aria-label="Excluir reserva"
                >
                  ✕
                </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function hybridAdminBadge(g: GiftItemRecord, claims: GiftClaimRecord[]): string {
  const full = claims.find((c) => c.giftId === g.id && c.mode === 'full' && c.status !== 'expired');
  const quotas = `${g.claimedSlots}/${g.totalSlots} cotas de ${formatCents(g.priceCents)}`;
  if (full) return `${quotas} · ${full.status === 'confirmed' ? 'comprado' : 'reservado'} inteiro por ${full.guestName} — fora da lista`;
  if (g.availableSlots <= 0) return `${quotas} · cotas completas — fora da lista`;
  return quotas;
}

function HybridPriceFields({
  total,
  quota,
  onTotal,
  onQuota,
  pending,
}: {
  total: string;
  quota: string;
  onTotal: (v: string) => void;
  onQuota: (v: string) => void;
  pending: boolean;
}) {
  const t = Number(total.replace(',', '.'));
  const q = Number(quota.replace(',', '.'));
  const count = t > 0 && q > 0 ? Math.ceil(t / q) : 0;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
      <div className="flex flex-wrap gap-3">
        <div className="w-40">
          <label htmlFor="g-htotal" className="field-label text-xs">
            Valor total aprox. (R$)
          </label>
          <input
            id="g-htotal"
            name="priceReais"
            type="number"
            min={1}
            step="any"
            required
            value={total}
            onChange={(e) => onTotal(e.target.value)}
            placeholder="Ex.: 2000"
            className="field py-2.5 text-sm"
          />
        </div>
        <div className="w-36">
          <label htmlFor="g-hquota" className="field-label text-xs">
            Valor da cota (R$)
          </label>
          <input
            id="g-hquota"
            name="quotaReais"
            type="number"
            min={1}
            step="any"
            required
            value={quota}
            onChange={(e) => onQuota(e.target.value)}
            className="field py-2.5 text-sm"
          />
        </div>
        {count > 0 && (
          <p className="self-center text-xs text-ink/60">
            = <strong className="text-ink">{count} cotas</strong>
            {count * q !== t && ` (somam ${formatCents(Math.round(count * q * 100))})`}
          </p>
        )}
      </div>
      <button className="btn-primary min-h-[2.85rem] px-6 text-sm" disabled={pending}>
        {pending ? 'Salvando...' : 'Adicionar presente com cotas + lojas'}
      </button>
    </div>
  );
}

/** Mostra as lojas de um presente já cadastrado e permite editar os links. */
function GiftLinksInline({ giftId, links }: { giftId: number; links: { label: string; url: string }[] }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EditableLink[]>(links.length ? links : EMPTY_LINKS);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, startSave] = useTransition();

  if (!editing) {
    return (
      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink/55">
        {links.length === 0 ? (
          <span>Sem link de loja</span>
        ) : (
          links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-brick">
              {l.label}
            </a>
          ))
        )}
        <button
          type="button"
          onClick={() => {
            setDraft(links.length ? links : EMPTY_LINKS);
            setMsg(null);
            setEditing(true);
          }}
          className="font-semibold text-brick"
        >
          editar lojas
        </button>
      </p>
    );
  }

  return (
    <div className="mt-2 w-full max-w-xl space-y-2">
      <StoreLinksEditor links={draft} onChange={setDraft} />
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            startSave(async () => {
              const res = await updateGiftLinksAction(giftId, filledLinks(draft));
              if (res?.error) setMsg(res.error);
              else setEditing(false);
            })
          }
          className="btn-primary min-h-9 px-4 text-xs"
        >
          {saving ? 'Salvando...' : 'Salvar lojas'}
        </button>
        <button type="button" onClick={() => setEditing(false)} className="text-xs text-ink/55 underline">
          cancelar
        </button>
        {msg && <span className="text-xs text-wine">{msg}</span>}
      </div>
    </div>
  );
}

function ClaimStatusBadge({ claim }: { claim: GiftClaimRecord }) {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  if (claim.status === 'confirmed') {
    return <p className="mt-1 text-xs font-semibold text-emerald-800">✓ Confirmou que comprou</p>;
  }
  if (claim.status === 'pending' && claim.expiresAt) {
    return (
      <p className="mt-1 text-xs font-semibold text-amber-800">
        ⏳ Reservado, aguardando confirmação · expira {fmt(claim.expiresAt)}
      </p>
    );
  }
  return (
    <p className="mt-1 text-xs font-semibold text-ink/50">
      ⌛ Reserva expirou sem confirmação — o item voltou para a lista
    </p>
  );
}
