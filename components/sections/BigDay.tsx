import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle, TornEdge } from '@/components/ui/Doodles';
import { BigDayGuestNote } from '@/components/guest/PersonalizedBits';

export function BigDay() {
  const { bigDay, date, venue } = wedding;

  const items = [
    { icon: 'calendar' as const, label: 'Data', value: date.label, pending: !date.isDefined },
    { icon: 'clock' as const, label: 'Horário', value: date.time, pending: !date.isDefined || date.time === 'A definir' },
    {
      icon: 'pin' as const,
      label: 'Local',
      value: venue.name,
      pending: !venue.address,
      note: venue.address ?? venue.pendingNote,
    },
  ];

  return (
    <section id="grande-dia" className="relative scroll-mt-4">
      <TornEdge className="text-paper" />
      <div className="section bg-paper py-20 sm:py-28" style={{ backgroundImage: 'inherit' }}>
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-xl text-center" data-reveal>
            <p className="eyebrow">o grande dia</p>
            <h2 className="title mt-2">{bigDay.title}</h2>
            <p className="lead mt-4">{bigDay.text}</p>
          </div>

          {/* Cartão-convite */}
          <div className="relative mx-auto mt-12 max-w-2xl sm:mt-16" data-reveal style={{ '--d': '.1s' } as CSSProperties}>
            <div
              className="relative rotate-[-0.4deg] bg-cream px-6 py-8 shadow-[0_18px_40px_-18px_rgb(52_37_31/0.45)] sm:px-11 sm:py-11"
              style={{ backgroundImage: 'inherit', borderRadius: '4px 8px 5px 9px / 9px 5px 8px 4px' }}
            >
              <span className="tape -top-3 left-8 -rotate-6" />
              <span className="tape -top-3 right-8 rotate-[5deg]" />

              {/* moldura interna desenhada à mão */}
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] text-brick/45"
                preserveAspectRatio="none"
                viewBox="0 0 100 100"
                fill="none"
                stroke="currentColor"
                strokeWidth=".4"
                vectorEffect="non-scaling-stroke"
              >
                <path
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="1.3"
                  d="M1.5 2c32-.8 64-.6 97 .3.6 32 .5 64-.2 96-32 .7-64 .6-96.6-.2C.9 66 .8 34 1.5 2Z"
                />
              </svg>

              <BigDayGuestNote />

              <dl className="relative grid gap-7 sm:grid-cols-3 sm:gap-4">
                {items.map((it, i) => (
                  <div
                    key={it.label}
                    className={`flex items-start gap-4 sm:flex-col sm:items-center sm:px-2 sm:text-center ${
                      i > 0 ? 'sm:border-l sm:border-dashed sm:border-brick/25' : ''
                    }`}
                  >
                    <Doodle name={it.icon} draw delay={0.2 + i * 0.15} className="h-10 w-10 shrink-0 text-brick" />
                    <div>
                      <dt className="text-xs font-bold tracking-[0.2em] text-ink/60 uppercase">{it.label}</dt>
                      <dd className="mt-1">
                        <span
                          className={
                            it.pending && it.value === 'A definir'
                              ? 'font-hand text-[1.9rem] leading-none text-brick'
                              : 'font-serif text-2xl leading-tight text-ink'
                          }
                        >
                          {it.value}
                        </span>
                        {it.note && (
                          <span className={`mt-1 block text-xs leading-relaxed ${it.pending ? 'text-ink/60 italic' : 'text-ink-soft'}`}>
                            {it.note}
                          </span>
                        )}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>

              {/* Ações rápidas: Cardápio, Instagram do Espaço e Rota */}
              {(venue.menuUrl || venue.instagramUrl || venue.mapsUrl) && (
                <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3 border-t border-dashed border-brick/20 pt-6">
                  {venue.menuUrl && (
                    <a href={venue.menuUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-11 px-5 text-sm">
                      Ver cardápio ↗
                    </a>
                  )}
                  {venue.instagramUrl && (
                    <a href={venue.instagramUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-11 px-5 text-sm">
                      Conhecer {venue.handle ?? venue.name} ↗
                    </a>
                  )}
                  {venue.mapsUrl && (
                    <a href={venue.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-11 px-5 text-sm">
                      Abrir no Maps ↗
                    </a>
                  )}
                </div>
              )}

              {/* Mapa incorporado com moldura artesanal */}
              {venue.mapsEmbedUrl && (
                <div className="relative mt-7 overflow-hidden rounded-xl border border-ink/15 bg-paper shadow-inner">
                  <iframe
                    src={venue.mapsEmbedUrl}
                    title={`Localização do ${venue.name}`}
                    className="block h-64 w-full border-0 sm:h-72"
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <TornEdge flip className="text-paper" />
    </section>
  );
}
