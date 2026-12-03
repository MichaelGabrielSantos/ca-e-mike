import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle, TornEdge } from '@/components/ui/Doodles';
import { BigDayGuestNote } from '@/components/guest/PersonalizedBits';
import { DressCode } from './DressCode';

export function BigDay() {
  const { bigDay, date, venue } = wedding;

  return (
    <section id="grande-dia" className="relative scroll-mt-14">
      <TornEdge className="text-paper" />
      <div className="bg-paper px-5 py-14 sm:px-8 sm:py-22" style={{ backgroundImage: 'inherit' }}>
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-xl text-center" data-reveal>
            <p className="eyebrow">{bigDay.eyebrow}</p>
            <h2 className="title mt-2">{bigDay.title}</h2>
            <p className="lead mt-2.5">{bigDay.text}</p>
          </div>

          {/* Bloco prático de localização e chegada (sem repetir os cards de O essencial) */}
          <div
            className="relative mx-auto mt-9 max-w-3xl"
            data-reveal
            style={{ '--d': '.06s' } as CSSProperties}
          >
            <div
              className="relative rotate-[-0.2deg] bg-cream px-5 py-7 shadow-[0_18px_40px_-18px_rgb(52_37_31/0.4)] sm:px-9 sm:py-9"
              style={{ backgroundImage: 'inherit', borderRadius: '4px 8px 5px 9px / 9px 5px 8px 4px' }}
            >
              <span className="tape -top-3 left-8 -rotate-6" />
              <span className="tape -top-3 right-8 rotate-[5deg]" />

              <BigDayGuestNote />

              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3.5">
                  <Doodle name="pin" draw className="mt-0.5 h-9 w-9 shrink-0 text-brick" />
                  <div>
                    <h3 className="font-serif text-2xl text-ink sm:text-3xl">Restaurante {venue.name}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{venue.address}</p>
                    <p className="mt-1 text-xs font-semibold text-wine">
                      {venue.arrivalNote} · Término previsto às {date.time.split('às')[1]?.trim() ?? '23h'}
                    </p>
                  </div>
                </div>

                {venue.mapsUrl && (
                  <a
                    href={venue.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary min-h-11 shrink-0 px-5 text-sm"
                  >
                    Como chegar (Maps) ↗
                  </a>
                )}
              </div>

              {(venue.menuUrl || venue.instagramUrl) && (
                <div className="mt-5 flex flex-wrap gap-2.5 border-t border-dashed border-brick/20 pt-4">
                  {venue.menuUrl && (
                    <a
                      href={venue.menuUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost min-h-10 px-4 text-xs sm:text-sm"
                    >
                      Cardápio do restaurante ↗
                    </a>
                  )}
                  {venue.instagramUrl && (
                    <a
                      href={venue.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost min-h-10 px-4 text-xs sm:text-sm"
                    >
                      Conhecer o espaço ({venue.handle}) ↗
                    </a>
                  )}
                </div>
              )}

              {venue.mapsEmbedUrl && (
                <div className="relative mt-5 overflow-hidden rounded-xl border border-ink/15 bg-paper shadow-inner">
                  <iframe
                    src={venue.mapsEmbedUrl}
                    title={`Localização do ${venue.name}`}
                    className="block h-52 w-full border-0 sm:h-64"
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Trajes e paleta integrados na mesma seção prática */}
          <DressCode />
        </div>
      </div>
      <TornEdge flip className="text-paper" />
    </section>
  );
}
