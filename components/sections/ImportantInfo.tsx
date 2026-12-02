import type { CSSProperties } from "react";
import { wedding } from "@/content/wedding";
import { PRICING, formatBRL } from "@/lib/rsvp";
import { Doodle } from "@/components/ui/Doodles";
import { ImportantInfoGuestGreeting } from "@/components/guest/PersonalizedBits";

export function ImportantInfo() {
  const { lunchInfo, couple, venue } = wedding;

  return (
    <section id="almoco" className="section scroll-mt-16">
      <div className="mx-auto max-w-2xl">
        <div className="text-center" data-reveal>
          <p className="eyebrow">{lunchInfo.eyebrow}</p>
          <h2 className="title mt-2">{lunchInfo.title}</h2>
          <p className="lead mt-3">{lunchInfo.subtitle}</p>
        </div>

        {/* Carta pessoal dos noivos */}
        <article
          className="relative mx-auto mt-10 rotate-[0.3deg] rounded-2xl bg-[#fbf5ec] px-6 pt-10 pb-9 shadow-[0_16px_36px_-18px_rgb(52_37_31/0.35)] ring-1 ring-ink/8 sm:mt-12 sm:px-11 sm:pt-12 sm:pb-11"
          style={{ "--r": "0.3deg" } as CSSProperties}
          data-reveal
        >
          <span className="tape -top-3 left-1/2 -translate-x-1/2 rotate-1" />

          {/* 1. A escolha do formato */}
          <div className="space-y-4 text-[1.02rem] leading-[1.8] text-ink-soft sm:text-[1.0625rem]">
            <ImportantInfoGuestGreeting />
            {lunchInfo.formatIntro.map((p, i) => (
              <p key={i} className={i === 2 ? "font-medium text-ink" : ""}>
                {p}
              </p>
            ))}
          </div>

          {/* 2. Menu incluído e valores claros (sem aparência comercial) */}
          <div
            className="my-7 rounded-xl border border-dashed border-ink/20 bg-cream/70 px-5 py-5 sm:px-6"
            role="group"
            aria-label="Menu e valores por pessoa no restaurante"
          >
            <p className="text-[0.98rem] leading-relaxed text-ink">
              {lunchInfo.menuIntro}
            </p>

            <ul
              className="mt-3 flex flex-wrap gap-2"
              aria-label="Itens incluídos no Jantar"
            >
              {lunchInfo.includedItems.map((item) => (
                <li
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#fbf5ec] px-3 py-1 text-xs font-semibold text-wine ring-1 ring-ink/10"
                >
                  <span className="text-brick" aria-hidden="true">
                    •
                  </span>
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-1.5 border-t border-dashed border-ink/15 pt-4 text-[1rem] text-ink">
              <p>
                <strong>Adultos: {formatBRL(PRICING.adult)} por pessoa.</strong>
              </p>
              <p>
                <strong>
                  Crianças: {formatBRL(PRICING.child)} por pessoa.
                </strong>
              </p>
            </div>
          </div>

          {/* 3. Transparência e acolhimento */}
          <div className="space-y-4 text-[1.02rem] leading-[1.8] text-ink-soft sm:text-[1.0625rem]">
            <p>{lunchInfo.transparencyNote}</p>
            {lunchInfo.empathyParagraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          {/* 4. Valorização da presença */}
          <div className="my-7 border-y border-dashed border-brick/25 py-5 text-center">
            <p className="font-serif text-2xl leading-snug text-wine italic sm:text-3xl">
              {lunchInfo.presenceHighlight}
              <Doodle
                name="heartFilled"
                className="ml-2 inline-block h-5 w-5 align-[-0.08em] text-brick not-italic"
              />
            </p>
          </div>

          <div className="space-y-4 text-[1.02rem] leading-[1.8] text-ink-soft sm:text-[1.0625rem]">
            {lunchInfo.closingParagraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>

          <div className="mt-7 pr-1 text-right">
            <span className="block text-sm text-ink/60">
              {lunchInfo.signOff}
            </span>
            <span className="font-hand text-3xl text-brick sm:text-4xl">
              {couple.signature}.
            </span>
          </div>
        </article>

        <div className="mt-8 text-center" data-reveal>
          <a href="#rsvp" className="btn-primary px-7">
            Confirmar minha presença na lista →
          </a>
        </div>
      </div>
    </section>
  );
}
