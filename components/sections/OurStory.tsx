import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { PairedSnapshots, Snapshot } from '@/components/ui/Photos';

const ROTATIONS = [-2.8, 2.4, -2, 2.8, -1.8, 2.2, -2.5, 1.9];

/** Realça referências em negrito e citações entre aspas tipográficas. */
function renderParagraph(text: string) {
  const parts = text.split(/(1 Coríntios 13|“[^”]+”)/g);
  return parts.map((part, idx) => {
    if (part === '1 Coríntios 13') {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {part}
        </strong>
      );
    }
    if (part.startsWith('“') && part.endsWith('”')) {
      return (
        <em key={idx} className="font-serif text-[1.22em] text-wine italic">
          {part}
        </em>
      );
    }
    return part;
  });
}

export function OurStory() {
  const { story, couple } = wedding;
  return (
    <section id="historia" className="section scroll-mt-4">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-2xl text-center" data-reveal>
          <p className="eyebrow">{couple.signature}</p>
          <h2 className="title relative mt-2 inline-block">
            {story.title}
            <Doodle name="squiggle" draw className="mx-auto mt-2 h-3 w-40 text-brick/80" />
          </h2>
          <p className="lead mx-auto mt-5 max-w-xl font-serif text-2xl leading-snug text-wine italic sm:text-[1.75rem]">
            {story.intro}
          </p>
        </div>

        {/* Linha do tempo com os 4 capítulos principais */}
        <ol className="relative mt-14 space-y-16 sm:mt-20 sm:space-y-24">
          <span
            aria-hidden="true"
            className="absolute top-4 bottom-4 left-1/2 hidden w-px -translate-x-1/2 border-l-2 border-dashed border-brick/25 md:block"
          />

          {story.moments.map((m, i) => {
            const flip = i % 2 === 1;
            return (
              <li key={m.title} className="relative grid items-center gap-8 md:grid-cols-2 md:gap-16">
                <div
                  className={`mx-auto w-[min(82%,21rem)] ${flip ? 'md:order-2 md:mr-auto md:ml-0' : 'md:ml-auto md:mr-0'}`}
                  data-reveal
                  style={{ '--r': '0deg' } as CSSProperties}
                >
                  <Snapshot
                    photo={m.photo}
                    rotate={ROTATIONS[i % ROTATIONS.length]}
                    seed={i + 1}
                    tape={i % 3 === 1 ? 'corners' : 'center'}
                    sizes="(min-width: 768px) 340px, 82vw"
                  />
                </div>

                <div
                  className={`text-center md:text-left ${flip ? 'md:order-1 md:text-right' : ''}`}
                  data-reveal
                  style={{ '--d': '.12s' } as CSSProperties}
                >
                  <span className="font-hand inline-flex items-center gap-2 text-2xl text-brick">
                    <Doodle name="heartFilled" className="h-3.5 w-3.5" />
                    {m.label}
                  </span>
                  <h3 className="mt-1 font-serif text-3xl leading-tight text-ink sm:text-4xl">{m.title}</h3>
                  <div className={`mx-auto mt-4 max-w-md space-y-3.5 md:mx-0 ${flip ? 'md:ml-auto' : ''}`}>
                    {m.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="lead">
                        {renderParagraph(p)}
                      </p>
                    ))}
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-1/2 hidden h-3 w-3 -translate-1/2 rounded-full border-2 border-brick bg-cream md:block"
                />
              </li>
            );
          })}
        </ol>

        {/* Encerramento da carta: "É assim que queremos celebrar." */}
        <article
          className="paper-card relative mx-auto mt-20 max-w-2xl rotate-[-0.4deg] px-6 py-9 text-center sm:mt-24 sm:px-12 sm:py-12"
          style={{ '--r': '-0.4deg' } as CSSProperties}
          data-reveal
        >
          <span className="tape -top-3 left-1/2 -translate-x-1/2 rotate-1" />
          <div className="space-y-4 text-[1.0625rem] leading-relaxed text-ink-soft sm:text-lg">
            {story.closing.paragraphs.map((p, idx) => (
              <p key={idx} className={idx === 0 ? 'font-serif text-2xl text-ink sm:text-3xl' : ''}>
                {p}
              </p>
            ))}
          </div>

          <div className="mt-7 flex flex-col items-center">
            <span className="text-sm text-ink/60">{story.closing.signOff}</span>
            <span className="font-hand mt-1 text-4xl text-brick sm:text-5xl">{story.closing.signature}</span>
            <Doodle name="squiggle" draw className="mt-4 h-3 w-32 text-brick/50" />
            <p className="mt-4 font-serif text-xl text-wine italic sm:text-2xl">{story.closing.tagline}</p>
          </div>
        </article>

        {/* Destaque especial: Foto Parzinho lado a lado (parzin1 + parzin2) */}
        <div className="mt-20 sm:mt-28" data-reveal>
          <PairedSnapshots
            left={story.pairedPhotos.left}
            right={story.pairedPhotos.right}
            caption={story.pairedPhotos.caption}
          />
        </div>

        {/* Mural de recortes e polaroids com as demais fotos */}
        <div className="mt-20 sm:mt-24">
          <div className="text-center" data-reveal>
            <p className="eyebrow">nosso álbum</p>
            <h3 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">{story.albumTitle}</h3>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4">
            {story.album.map((photo, i) => (
              <div
                key={photo.src ?? i}
                data-reveal
                style={{ '--d': `${(i % 4) * 0.08}s` } as CSSProperties}
                className={i % 2 === 1 ? 'mt-4 sm:mt-6' : ''}
              >
                <Snapshot
                  photo={photo}
                  rotate={ROTATIONS[(i + 2) % ROTATIONS.length]}
                  seed={i + 10}
                  tape={i % 3 === 0 ? 'corners' : 'center'}
                  sizes="(min-width: 768px) 240px, 46vw"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
