import Image from 'next/image';
import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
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
    <div id="traje" className="mt-14 scroll-mt-16 sm:mt-18">
      <div className="mx-auto max-w-xl text-center" data-reveal>
        <p className="eyebrow">{dressCode.eyebrow}</p>
        <h3 className="mt-1 font-serif text-3xl leading-tight text-ink sm:text-4xl">
          {dressCode.title}
        </h3>
        <p className="mt-2 text-[0.98rem] text-ink-soft">{dressCode.intro}</p>
      </div>

      <div className="mt-7 grid gap-3.5 md:grid-cols-2">
        <article
          className="rounded-2xl bg-[#fdf8f1] p-5 shadow-2xs ring-1 ring-ink/6"
          data-reveal
          style={{ '--d': '.05s' } as CSSProperties}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif text-2xl text-ink">{dressCode.women.title}</h4>
            <span className="rounded-full bg-brick/10 px-3 py-0.5 text-xs font-bold text-brick">
              {dressCode.women.badge}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{dressCode.women.text}</p>
        </article>

        <article
          className="rounded-2xl bg-[#fdf8f1] p-5 shadow-2xs ring-1 ring-ink/6"
          data-reveal
          style={{ '--d': '.1s' } as CSSProperties}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif text-2xl text-ink">{dressCode.men.title}</h4>
            <span className="rounded-full bg-paper px-3 py-0.5 text-xs font-bold text-ink/80">
              {dressCode.men.badge}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{dressCode.men.text}</p>
        </article>
      </div>

      <div
        className="relative mx-auto mt-5 rounded-2xl bg-[#FAF6EE] p-3.5 shadow-[0_12px_28px_-16px_rgb(52_37_31/0.3)] ring-1 ring-ink/8 sm:p-6"
        data-reveal
      >
        <div className="overflow-hidden rounded-xl">
          <Image
            src={dressCode.illustration.src}
            alt={dressCode.illustration.alt}
            width={dressCode.illustration.width}
            height={dressCode.illustration.height}
            sizes="(min-width: 1024px) 820px, 92vw"
            className="block h-auto w-full select-none"
          />
        </div>

        <div className="mt-2 text-center">
          <ProgressiveReveal
            openLabel="Ver os nomes das 13 cores sugeridas"
            closeLabel="Ocultar nomes das cores"
          >
            <ul className="mt-3 flex flex-wrap justify-center gap-x-3.5 gap-y-4 border-t border-dashed border-ink/12 pt-4 sm:gap-x-5">
              {dressCode.palette.map((c, i) => (
                <li key={c.name} className="flex w-[4.5rem] flex-col items-center text-center sm:w-20">
                  <span
                    aria-hidden="true"
                    className="block h-10 w-10 shadow-[inset_0_-3px_6px_rgb(0_0_0/0.08),0_4px_10px_-3px_rgb(52_37_31/0.2)] ring-2 ring-white"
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
    </div>
  );
}
