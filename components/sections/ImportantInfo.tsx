import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { ImportantInfoGuestGreeting } from '@/components/guest/PersonalizedBits';

/** Destaca "comanda individual" em negrito conforme solicitado. */
function renderWithBoldComanda(text: string) {
  const parts = text.split(/(comanda individual)/gi);
  return parts.map((part, i) =>
    part.toLowerCase() === 'comanda individual' ? (
      <strong key={i} className="font-semibold text-ink">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}

export function ImportantInfo() {
  const { celebration, couple } = wedding;

  return (
    <section id="celebrar" className="section scroll-mt-14 py-14 sm:py-20">
      <div className="mx-auto max-w-2xl">
        <div className="text-center" data-reveal>
          <p className="eyebrow">{celebration.eyebrow}</p>
          <h2 className="title mt-2">{celebration.title}</h2>
        </div>

        <article
          className="relative mx-auto mt-9 rotate-[0.3deg] rounded-2xl bg-[#fbf5ec] px-6 pt-9 pb-8 shadow-[0_16px_36px_-18px_rgb(52_37_31/0.35)] ring-1 ring-ink/8 sm:mt-11 sm:px-11 sm:pt-11 sm:pb-10"
          style={{ '--r': '0.3deg' } as CSSProperties}
          data-reveal
        >
          <span className="tape -top-3 left-1/2 -translate-x-1/2 rotate-1" />

          <div className="space-y-4 text-[1.02rem] leading-[1.78] text-ink-soft sm:text-[1.0625rem]">
            <ImportantInfoGuestGreeting />
            {celebration.paragraphsBeforeHighlight.map((p, i) => (
              <p key={i}>{renderWithBoldComanda(p)}</p>
            ))}
          </div>

          <div className="my-6 border-y border-dashed border-brick/25 py-4 text-center">
            <p className="font-serif text-2xl leading-snug text-wine italic sm:text-[1.75rem]">
              {celebration.highlight}
              <Doodle
                name="heartFilled"
                className="ml-2 inline-block h-4 w-4 align-[-0.06em] text-brick not-italic"
              />
            </p>
          </div>

          <p className="text-[1.02rem] leading-[1.78] text-ink-soft sm:text-[1.0625rem]">
            {celebration.closingParagraph}
          </p>

          <div className="mt-6 pr-1 text-right">
            <span className="block text-sm text-ink/60">{celebration.signOff}</span>
            <span className="font-hand text-3xl text-brick sm:text-4xl">{couple.signature}</span>
          </div>
        </article>
      </div>
    </section>
  );
}
