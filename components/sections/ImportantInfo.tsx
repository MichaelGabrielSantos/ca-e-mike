import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { PRICING, formatBRL } from '@/lib/rsvp';
import { Doodle } from '@/components/ui/Doodles';
import { ImportantInfoGuestGreeting } from '@/components/guest/PersonalizedBits';

export function ImportantInfo() {
  const { importantInfo, couple, venue } = wedding;
  const [p1, p2] = importantInfo.paragraphs;

  return (
    <section id="informacoes" className="section scroll-mt-4">
      <div className="mx-auto max-w-2xl">
        <div className="text-center" data-reveal>
          <p className="eyebrow">{importantInfo.eyebrow}</p>
          <h2 className="title mt-2">{importantInfo.title}</h2>
        </div>

        {/* Bilhete escrito pelos noivos */}
        <article
          className="relative mx-auto mt-12 rotate-[0.8deg] bg-[#fbf5ec] px-6 pt-10 pb-9 shadow-[0_16px_36px_-16px_rgb(52_37_31/0.4)] sm:px-12 sm:pt-12"
          style={
            {
              '--r': '0.8deg',
              backgroundImage:
                'repeating-linear-gradient(180deg, transparent 0 31px, rgb(112 44 43 / 0.09) 31px 32px), linear-gradient(90deg, transparent 0 2.25rem, rgb(168 61 48 / 0.2) 2.25rem calc(2.25rem + 1px), transparent calc(2.25rem + 1px))',
              backgroundPosition: '0 14px, 0 0',
              borderRadius: '3px 3px 6px 4px',
            } as CSSProperties
          }
          data-reveal
        >
          <span className="tape -top-3 left-1/2 -translate-x-1/2 rotate-2" />

          <div className="space-y-5 pl-4 text-[1.0625rem] leading-[1.85] text-ink sm:pl-6 sm:text-lg">
            <ImportantInfoGuestGreeting />
            <p>{p1}</p>

            {/* Quadro claro do Almoço Completo */}
            <div
              className="my-7 rounded-xl border border-dashed border-brick/30 bg-cream/75 px-5 py-5"
              role="group"
              aria-label="Valor do almoço completo por pessoa"
            >
              <p className="font-serif text-xl text-ink">
                Valor do almoço completo por pessoa:
              </p>

              {/* Itens inclusos no valor do almoço */}
              <div className="mt-2.5 mb-4 flex flex-wrap gap-2">
                {importantInfo.includedItems.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#fbf5ec] px-3 py-1 text-xs font-semibold text-wine ring-1 ring-brick/20"
                  >
                    <span className="text-brick" aria-hidden="true">✓</span>
                    {item}
                  </span>
                ))}
              </div>

              <PriceRow
                label="Adultos"
                detail="entrada + prato principal + sobremesa + bebidas"
                value={formatBRL(PRICING.adult)}
              />
              <PriceRow
                label="Crianças"
                detail="50% do valor adulto"
                value={formatBRL(PRICING.child)}
              />

              {venue.menuUrl && (
                <p className="mt-3 border-t border-dashed border-ink/15 pt-3 text-center text-xs text-ink/70">
                  Quer espiar as delícias que teremos?{' '}
                  <a
                    href={venue.menuUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-brick underline decoration-wavy underline-offset-4 hover:text-wine"
                  >
                    Veja o cardápio do {venue.name} ↗
                  </a>
                </p>
              )}
            </div>

            <p>{p2}</p>

            <p className="relative font-serif text-[1.45rem] leading-snug text-wine italic sm:text-[1.65rem]">
              {importantInfo.closing}
              <Doodle name="heartFilled" className="ml-1.5 inline-block h-5 w-5 align-[-0.1em] text-brick not-italic" />
            </p>
          </div>

          <p className="font-hand mt-6 pr-2 text-right text-3xl text-brick">com carinho, {couple.signature}</p>
        </article>
      </div>
    </section>
  );
}

function PriceRow({ label, detail, value }: { label: string; detail: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 py-1.5">
      <div>
        <span className="font-semibold text-ink">{label}</span>
        <span className="ml-2 text-xs text-ink/60 sm:text-sm">{detail}</span>
      </div>
      <span className="font-serif text-2xl text-ink tabular-nums">{value}</span>
    </div>
  );
}
