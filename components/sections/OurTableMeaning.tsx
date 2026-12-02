import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { ProgressiveReveal } from '@/components/story/StoryProgressive';

export function OurTableMeaning() {
  const { tableMeaning } = wedding;

  return (
    <section id="nossa-mesa" className="section scroll-mt-16 pt-6 sm:pt-10">
      <div className="mx-auto max-w-3xl">
        <article
          className="paper-card relative rotate-[-0.3deg] px-6 py-9 text-center sm:px-12 sm:py-12"
          style={{ '--r': '-0.3deg' } as CSSProperties}
          data-reveal
        >
          <span className="tape -top-3 left-1/2 -translate-x-1/2 rotate-1" />

          <p className="eyebrow">{tableMeaning.eyebrow}</p>
          <h2 className="mt-2 font-serif text-3xl leading-tight text-ink sm:text-5xl">
            {tableMeaning.title}
          </h2>

          {/* Frase-síntese clara e emocional */}
          <p className="mx-auto mt-4 max-w-xl text-[1.0625rem] font-medium leading-relaxed text-ink sm:text-lg">
            {tableMeaning.lead}
          </p>

          <p className="mx-auto mt-4 max-w-xl text-[1rem] leading-relaxed text-ink-soft">
            {tableMeaning.highlights[0]}
          </p>

          {/* Leitura progressiva do restante da carta */}
          <div className="mx-auto max-w-xl text-[1rem] leading-relaxed text-ink-soft">
            <ProgressiveReveal
              openLabel="Ler nossa mensagem completa sobre esse dia"
              closeLabel="Recolher mensagem"
            >
              <div className="mt-3 space-y-4">
                <p>{tableMeaning.highlights[1]}</p>
                {tableMeaning.letterContinuation.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </ProgressiveReveal>
          </div>

          <div className="mt-8 flex flex-col items-center border-t border-dashed border-ink/15 pt-6">
            <p className="font-serif text-2xl text-wine italic sm:text-3xl">
              {tableMeaning.tagline}
            </p>
            <Doodle name="squiggle" draw className="mt-3 h-3 w-28 text-brick/45" />
            <span className="mt-3 text-xs text-ink/55">{tableMeaning.signOff}</span>
            <span className="font-hand text-3xl text-brick sm:text-4xl">{tableMeaning.signature}</span>
          </div>
        </article>

        <div className="mt-7 text-center" data-reveal>
          <a
            href="#grande-dia"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink/65 underline-offset-4 transition-colors hover:text-brick hover:underline"
          >
            <span>Continuar · Ver data, horário e local</span>
            <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>
    </section>
  );
}
