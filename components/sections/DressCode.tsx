import Image from 'next/image';
import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { ProgressiveReveal } from '@/components/story/StoryProgressive';

const BLOB_RADII = [
  '54% 46% 48% 52% / 47% 53% 47% 53%',
  '47% 53% 52% 48% / 53% 46% 54% 47%',
  '52% 48% 45% 55% / 49% 54% 46% 51%',
  '49% 51% 54% 46% / 46% 49% 51% 54%',
];

export function DressCode() {
  const { dressCode } = wedding;

  return (
    <section id="traje" className="section scroll-mt-16 py-16 sm:py-22">
      <div className="mx-auto max-w-4xl">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <p className="eyebrow">{dressCode.eyebrow}</p>
          <h2 className="title mt-2">{dressCode.title}</h2>
          <p className="lead mt-3">{dressCode.intro}</p>
        </div>

        {/* Orientações diretas primeiro: Para Elas & Para Eles */}
        <div className="mt-9 grid gap-4 md:grid-cols-2">
          <article
            className="relative rounded-2xl border border-ink/10 bg-[#fdf8f1] p-5 shadow-2xs sm:p-6"
            data-reveal
            style={{ '--d': '.06s' } as CSSProperties}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-2xl text-ink sm:text-3xl">{dressCode.women.title}</h3>
              <span className="rounded-full bg-brick/10 px-3 py-1 text-xs font-bold text-brick">
                {dressCode.women.badge}
              </span>
            </div>
            <p className="mt-2.5 text-[0.95rem] leading-relaxed text-ink-soft">
              {dressCode.women.text}
            </p>
          </article>

          <article
            className="relative rounded-2xl border border-ink/10 bg-[#fdf8f1] p-5 shadow-2xs sm:p-6"
            data-reveal
            style={{ '--d': '.12s' } as CSSProperties}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-2xl text-ink sm:text-3xl">{dressCode.men.title}</h3>
              <span className="rounded-full bg-paper px-3 py-1 text-xs font-bold text-ink/80">
                {dressCode.men.badge}
              </span>
            </div>
            <p className="mt-2.5 text-[0.95rem] leading-relaxed text-ink-soft">
              {dressCode.men.text}
            </p>
          </article>
        </div>

        {/* Prancha de aquarela + detalhe expansível dos nomes dos tons */}
        <div
          className="relative mx-auto mt-7 rounded-2xl bg-[#FAF6EE] p-4 shadow-[0_14px_34px_-16px_rgb(52_37_31/0.3)] ring-1 ring-ink/8 sm:p-7"
          data-reveal
          style={{ '--d': '.16s' } as CSSProperties}
        >
          <span className="tape -top-3 left-1/2 -translate-x-1/2 -rotate-1" />

          <div className="overflow-hidden rounded-xl">
            <Image
              src={dressCode.illustration.src}
              alt={dressCode.illustration.alt}
              width={dressCode.illustration.width}
              height={dressCode.illustration.height}
              sizes="(min-width: 1024px) 840px, 92vw"
              className="block h-auto w-full select-none"
            />
          </div>

          <div className="mt-3 text-center">
            <ProgressiveReveal
              openLabel="Consultar os nomes das 13 cores da paleta"
              closeLabel="Ocultar nomes das cores"
            >
              <ul className="mt-4 flex flex-wrap justify-center gap-x-3.5 gap-y-4 border-t border-dashed border-ink/12 pt-5 sm:gap-x-5">
                {dressCode.palette.map((c, i) => (
                  <li key={c.name} className="flex w-[4.6rem] flex-col items-center text-center sm:w-20">
                    <span
                      aria-hidden="true"
                      className="block h-10 w-10 shadow-[inset_0_-3px_6px_rgb(0_0_0/0.08),0_4px_10px_-3px_rgb(52_37_31/0.2)] ring-2 ring-white sm:h-11 sm:w-11"
                      style={{
                        borderRadius: BLOB_RADII[i % BLOB_RADII.length],
                        background: `radial-gradient(circle at 32% 30%, ${c.dressHex}, ${c.dotHex})`,
                      }}
                    />
                    <span className="mt-1.5 text-[0.72rem] leading-tight font-semibold text-ink/80">
                      {c.name}
                    </span>
                  </li>
                ))}
              </ul>
            </ProgressiveReveal>
          </div>
        </div>

        <p className="font-hand mt-6 text-center text-2xl text-wine/80" data-reveal>
          o mais importante é você se sentir bem, confortável e feliz com a gente
          <Doodle name="heartFilled" className="ml-1.5 inline-block h-4 w-4 align-[-0.05em] text-brick" />
        </p>
      </div>
    </section>
  );
}
