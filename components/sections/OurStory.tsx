import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { PairedSnapshots, Snapshot } from '@/components/ui/Photos';

const ROTATIONS = [-2.8, 2.4, -2, 2.8, -1.8, 2.2, -2.5, 1.9];

export function OurStory() {
  const { story } = wedding;
  return (
    <section id="historia" className="section scroll-mt-4">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-xl text-center" data-reveal>
          <p className="eyebrow">a nossa história</p>
          <h2 className="title relative mt-2 inline-block">
            {story.title}
            <Doodle name="squiggle" draw className="mx-auto mt-2 h-3 w-40 text-brick/80" />
          </h2>
          <p className="lead mt-4">{story.intro}</p>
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
                  <p className={`lead mx-auto mt-3 max-w-sm md:mx-0 ${flip ? 'md:ml-auto' : ''}`}>{m.text}</p>
                </div>

                <span
                  aria-hidden="true"
                  className="absolute top-1/2 left-1/2 hidden h-3 w-3 -translate-1/2 rounded-full border-2 border-brick bg-cream md:block"
                />
              </li>
            );
          })}
        </ol>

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

        <p className="font-hand mt-16 text-center text-3xl text-brick sm:mt-20" data-reveal>
          ...e o resto da história a gente escreve com você lá
          <Doodle name="heart" draw className="ml-2 inline-block h-7 w-7 align-[-0.2em]" />
        </p>
      </div>
    </section>
  );
}
