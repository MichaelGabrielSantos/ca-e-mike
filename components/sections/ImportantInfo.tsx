import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { PRICING, formatBRL } from '@/lib/rsvp';
import { Doodle } from '@/components/ui/Doodles';
import { ImportantInfoGuestGreeting } from '@/components/guest/PersonalizedBits';

export function ImportantInfo() {
  const { importantInfo, couple } = wedding;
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
          style={{
            '--r': '0.8deg',
            backgroundImage:
              'repeating-linear-gradient(180deg, transparent 0 31px, rgb(112 44 43 / 0.09) 31px 32px), linear-gradient(90deg, transparent 0 2.25rem, rgb(168 61 48 / 0.2) 2.25rem calc(2.25rem + 1px), transparent calc(2.25rem + 1px))',
            backgroundPosition: '0 14px, 0 0',
            borderRadius: '3px 3px 6px 4px',
          } as CSSProperties}
          data-reveal
        >
          <span className="tape -top-3 left-1/2 -translate-x-1/2 rotate-2" />

          <div className="space-y-5 pl-4 text-[1.0625rem] leading-[1.85] text-ink sm:pl-6 sm:text-lg">
            <ImportantInfoGuestGreeting />
            <p>{p1}</p>

            {/* Valores: claros, sem cara de ingresso, como um cardápio escrito à mão */}
            <div className="my-7 rounded-lg border border-dashed border-ink/20 bg-cream/60 px-5 py-4" role="group" aria-label="Valor por pessoa">
              <p className="mb-1 text-sm text-ink/60">O valor será de:</p>
              <PriceRow label="Adultos" detail="por pessoa" value={formatBRL(PRICING.adult)} />
              <PriceRow label="Crianças" detail="metade do valor" value={formatBRL(PRICING.child)} />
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
    <div className="flex items-baseline gap-3 py-1.5">
      <span className="font-semibold text-ink">{label}</span>
      <span className="text-sm text-ink/55">{detail}</span>
      <span aria-hidden="true" className="mx-1 flex-1 translate-y-[-0.3em] border-b-2 border-dotted border-ink/20" />
      <span className="font-serif text-2xl text-ink">{value}</span>
    </div>
  );
}
