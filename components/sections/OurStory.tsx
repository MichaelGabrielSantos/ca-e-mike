import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { PairedSnapshots, Snapshot } from '@/components/ui/Photos';
import { ProgressiveReveal } from '@/components/story/StoryProgressive';

const ROTATIONS = [-2.4, 2.2, -1.9, 2.4, -1.8, 2.1, -2.3, 1.8, -2];

/** Realça referências pontuais em negrito e citações entre aspas tipográficas. */
function renderStoryText(text: string) {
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
        <em key={idx} className="font-serif text-[1.16em] text-wine italic">
          {part}
        </em>
      );
    }
    return part;
  });
}

export function OurStory() {
  const { story } = wedding;
  const initialAlbum = story.album.slice(0, 4);
  const extraAlbum = story.album.slice(4);

  return (
    <section id="historia" className="section scroll-mt-14 py-16 sm:py-24">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-xl text-center" data-reveal>
          <p className="eyebrow">{story.eyebrow}</p>
          <h2 className="title relative mt-2 inline-block">
            {story.title}
            <Doodle name="squiggle" draw className="mx-auto mt-2 h-3 w-36 text-brick/80" />
          </h2>
          <p className="mx-auto mt-4 max-w-lg font-serif text-xl leading-snug text-wine italic sm:text-2xl">
            {story.intro}
          </p>
        </div>

        {/* Capítulos curtos com protagonismo para as fotografias */}
        <ol className="relative mt-12 space-y-12 sm:mt-16 sm:space-y-18">
          <span
            aria-hidden="true"
            className="absolute top-4 bottom-4 left-1/2 hidden w-px -translate-x-1/2 border-l-2 border-dashed border-brick/25 md:block"
          />

          {story.moments.map((m, i) => {
            const flip = i % 2 === 1;
            return (
              <li key={m.title} className="relative grid items-center gap-6 md:grid-cols-2 md:gap-14">
                <div
                  className={`mx-auto w-[min(82%,20.5rem)] ${flip ? 'md:order-2 md:mr-auto md:ml-0' : 'md:ml-auto md:mr-0'}`}
                  data-reveal
                  style={{ '--r': '0deg' } as CSSProperties}
                >
                  <Snapshot
                    photo={m.photo}
                    rotate={ROTATIONS[i % ROTATIONS.length]}
                    seed={i + 1}
                    tape={i % 2 === 1 ? 'corners' : 'center'}
                    sizes="(min-width: 768px) 328px, 82vw"
                  />
                </div>

                <div
                  className={`text-center md:text-left ${flip ? 'md:order-1 md:text-right' : ''}`}
                  data-reveal
                  style={{ '--d': '.08s' } as CSSProperties}
                >
                  <span className="font-hand inline-flex items-center gap-2 text-2xl text-brick">
                    <Doodle name="heartFilled" className="h-3.5 w-3.5" />
                    {m.label}
                  </span>
                  <h3 className="mt-1 font-serif text-2xl leading-tight text-ink sm:text-4xl">{m.title}</h3>
                  <p className={`mx-auto mt-2.5 max-w-md text-[0.98rem] leading-relaxed text-ink-soft md:mx-0 ${flip ? 'md:ml-auto' : ''}`}>
                    {renderStoryText(m.text)}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-1/2 hidden h-3 w-3 -translate-1/2 rounded-full border-2 border-brick bg-cream md:block"
                />
              </li>
            );
          })}
        </ol>

        {/* Foto Parzinho lado a lado */}
        <div className="mt-16 sm:mt-22" data-reveal>
          <PairedSnapshots
            left={story.pairedPhotos.left}
            right={story.pairedPhotos.right}
            caption={story.pairedPhotos.caption}
          />
        </div>

        {/* Álbum de memórias */}
        <div className="mt-16 sm:mt-20">
          <div className="text-center" data-reveal>
            <p className="eyebrow">{story.albumSubtitle}</p>
            <h3 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">{story.albumTitle}</h3>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4">
            {initialAlbum.map((photo, i) => (
              <div key={photo.src ?? i} className={i % 2 === 1 ? 'mt-3 sm:mt-5' : ''}>
                <Snapshot
                  photo={photo}
                  rotate={ROTATIONS[(i + 2) % ROTATIONS.length]}
                  seed={i + 10}
                  tape={i % 2 === 0 ? 'center' : 'corners'}
                  sizes="(min-width: 768px) 230px, 45vw"
                />
              </div>
            ))}
          </div>

          {extraAlbum.length > 0 && (
            <ProgressiveReveal
              buttonVariant="ghost"
              openLabel={`Ver todas as fotos do álbum (+${extraAlbum.length})`}
              closeLabel="Recolher fotos"
            >
              <div className="mt-4 grid grid-cols-2 gap-4 pt-2 sm:gap-6 md:grid-cols-5">
                {extraAlbum.map((photo, i) => (
                  <div key={photo.src ?? i} className={i % 2 === 0 ? 'mt-2 sm:mt-4' : ''}>
                    <Snapshot
                      photo={photo}
                      rotate={ROTATIONS[(i + 5) % ROTATIONS.length]}
                      seed={i + 20}
                      tape="center"
                      sizes="(min-width: 768px) 200px, 45vw"
                    />
                  </div>
                ))}
              </div>
            </ProgressiveReveal>
          )}
        </div>

        <div className="mt-12 text-center" data-reveal>
          <a
            href="#rsvp"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brick underline decoration-brick/45 decoration-wavy underline-offset-4 hover:text-wine"
          >
            <span>Ainda não confirmou presença? Reservar meu lugar à mesa</span>
            <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>
    </section>
  );
}
