'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import type { GiftClaimRecord, GiftItemRecord } from '@/lib/repo';
import { formatBRL } from '@/lib/rsvp';
import {
  createGiftAction,
  deleteGiftAction,
  deleteGiftClaimAction,
  seedSampleGiftAction,
  toggleGiftAction,
} from './actions';

function formatCents(cents: number): string {
  const reais = cents / 100;
  if (Number.isInteger(reais)) return formatBRL(reais);
  return reais.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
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
  const [kind, setKind] = useState<'quota' | 'product'>('quota');
  const [slots, setSlots] = useState('6');
  const [price, setPrice] = useState('50');
  const [mutPending, start] = useTransition();

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      if (kind === 'quota') {
        setSlots('6');
        setPrice('50');
      } else {
        setSlots('1');
        setPrice('');
      }
    }
  }, [state, kind]);

  const numericSlots = Math.max(1, Number(slots) || 1);
  const numericPrice = Math.max(0, Number(price.replace(',', '.')) || 0);
  const totalQuotaPreview = numericSlots * numericPrice;

  const totalPixReceivedCents = claims.reduce((acc, c) => acc + (c.giftKind !== 'product' ? c.amountCents : 0), 0);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#fdf8f1] p-5 ring-1 ring-ink/5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl text-ink">Lista de Presentes &amp; Cotas Divertidas</h2>
            <p className="mt-1 text-sm text-ink/60">
              Cadastre presentes em cotas via Pix (bem-humorados!) ou links externos de lojas. Conforme os convidados confirmam, as cotas/itens travam automaticamente para ninguém comprar repetido.
            </p>
          </div>
          {gifts.length === 0 && (
            <button
              type="button"
              disabled={mutPending}
              onClick={() => start(() => seedSampleGiftAction())}
              className="btn-ghost min-h-10 px-4 text-xs"
            >
              + Adicionar exemplo da Coberta (6 × R$ 50)
            </button>
          )}
        </div>

        {/* Seletor do tipo de presente */}
        <div className="mt-5 inline-flex rounded-full bg-ink/5 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setKind('quota');
              setSlots('6');
              setPrice('50');
            }}
            className={`rounded-full px-4 py-2 transition-colors ${
              kind === 'quota' ? 'bg-cream text-ink shadow-xs' : 'text-ink/60 hover:text-ink'
            }`}
          >
            ✨ Cotas via Pix (ex.: 6 cotas de R$ 50)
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
            🎁 Produto com Link de Loja
          </button>
        </div>

        <form ref={formRef} action={action} className="mt-4 space-y-3">
          <input type="hidden" name="kind" value={kind} />

          <div className="grid gap-3 sm:grid-cols-[5.5rem_1fr]">
            <div>
              <label htmlFor="g-emoji" className="field-label text-xs">
                Emoji
              </label>
              <input
                id="g-emoji"
                name="emoji"
                maxLength={4}
                defaultValue={kind === 'quota' ? '🛌' : '🎁'}
                className="field py-2.5 text-center text-lg"
              />
            </div>
            <div>
              <label htmlFor="g-title" className="field-label text-xs">
                Nome do presente
              </label>
              <input
                id="g-title"
                name="title"
                required
                maxLength={120}
                placeholder={
                  kind === 'quota'
                    ? 'Ex.: Coberta para o noivo dormir sempre coberto de razão'
                    : 'Ex.: Jogo de taças de vinho'
                }
                className="field py-2.5 text-sm"
              />
            </div>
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
                  ? 'Ex.: Item raríssimo, mas com a ajuda de vocês a gente chega lá!'
                  : 'Ex.: Cor transparente ou similar'
              }
              className="field py-2.5 text-sm"
            />
          </div>

          {kind === 'quota' ? (
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <div>
                <label htmlFor="g-slots" className="field-label text-xs">
                  Quantidade de cotas
                </label>
                <input
                  id="g-slots"
                  name="totalSlots"
                  type="number"
                  min={1}
                  max={200}
                  value={slots}
                  onChange={(e) => setSlots(e.target.value)}
                  className="field py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="g-price" className="field-label text-xs">
                  Valor de cada cota (R$)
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
                {pending ? 'Adicionando...' : `Adicionar (total ${formatBRL(totalQuotaPreview)})`}
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-[1.6fr_0.7fr_0.6fr_auto] sm:items-end">
              <div>
                <label htmlFor="g-url" className="field-label text-xs">
                  Link do produto (https://...)
                </label>
                <input
                  id="g-url"
                  name="productUrl"
                  type="url"
                  required
                  placeholder="https://..."
                  className="field py-2.5 text-sm"
                />
              </div>
              <div>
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
              <div>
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
              <button className="btn-primary min-h-[2.85rem] px-5 text-sm" disabled={pending}>
                {pending ? 'Salvando...' : 'Adicionar'}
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
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                    <span>
                      {g.emoji} {g.title}
                    </span>
                    <span className="rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold text-ink/70">
                      {g.kind === 'quota'
                        ? `${g.claimedSlots}/${g.totalSlots} cotas (${formatCents(g.priceCents)} cada)`
                        : `${g.claimedSlots}/${g.totalSlots} reservado`}
                    </span>
                    {!g.active && (
                      <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs text-ink/55">oculto</span>
                    )}
                  </p>
                  {g.description && <p className="text-xs text-ink/55">{g.description}</p>}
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
                      window.confirm(`Excluir o presente "${g.title}" e todas as suas reservas?`) &&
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
                      : c.giftKind === 'quota'
                        ? `✨ ${c.quantity} cota${c.quantity > 1 ? 's' : ''} — ${c.giftTitle}`
                        : `🎁 Produto reservado — ${c.giftTitle}`}
                    {c.amountCents > 0 && (
                      <strong className="ml-1.5 text-ink">({formatCents(c.amountCents)})</strong>
                    )}
                  </p>
                  {c.note && <p className="mt-1 text-sm text-ink/70 italic">“{c.note}”</p>}
                  <p className="mt-1 text-xs text-ink/40">
                    {new Date(c.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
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
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

