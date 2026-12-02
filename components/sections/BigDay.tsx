import type { CSSProperties } from "react";
import { wedding } from "@/content/wedding";
import { Doodle, TornEdge } from "@/components/ui/Doodles";
import { BigDayGuestNote } from "@/components/guest/PersonalizedBits";

export function BigDay() {
  const { bigDay, date, venue } = wedding;

  const items = [
    {
      icon: "calendar" as const,
      label: "Data",
      value: date.shortDate,
      note: date.weekday,
      pending: !date.isDefined,
    },
    {
      icon: "clock" as const,
      label: "Horário",
      value: date.time,
      note: "Recepção para o jantar",
      pending: !date.isDefined,
    },
    {
      icon: "pin" as const,
      label: "Local",
      value: `Restaurante ${venue.name}`,
      pending: !venue.address,
      note: venue.address ?? venue.pendingNote,
    },
  ];

  return (
    <section id="grande-dia" className="relative scroll-mt-16">
      <TornEdge className="text-paper" />
      <div
        className="section bg-paper py-18 sm:py-24"
        style={{ backgroundImage: "inherit" }}
      >
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-xl text-center" data-reveal>
            <p className="eyebrow">{bigDay.eyebrow}</p>
            <h2 className="title mt-2">{bigDay.title}</h2>
            <p className="lead mt-3">{bigDay.text}</p>
          </div>

          {/* Cartão-convite */}
          <div
            className="relative mx-auto mt-10 max-w-2xl sm:mt-14"
            data-reveal
            style={{ "--d": ".08s" } as CSSProperties}
          >
            <div
              className="relative rotate-[-0.3deg] bg-cream px-5 py-8 shadow-[0_18px_40px_-18px_rgb(52_37_31/0.45)] sm:px-11 sm:py-11"
              style={{
                backgroundImage: "inherit",
                borderRadius: "4px 8px 5px 9px / 9px 5px 8px 4px",
              }}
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

              <dl className="relative grid gap-6 sm:grid-cols-3 sm:gap-4">
                {items.map((it, i) => (
                  <div
                    key={it.label}
                    className={`flex items-start gap-4 sm:flex-col sm:items-center sm:px-2 sm:text-center ${
                      i > 0
                        ? "border-t border-dashed border-brick/20 pt-5 sm:border-t-0 sm:border-l sm:pt-0"
                        : ""
                    }`}
                  >
                    <Doodle
                      name={it.icon}
                      draw
                      delay={0.15 + i * 0.12}
                      className="h-9 w-9 shrink-0 text-brick"
                    />
                    <div>
                      <dt className="text-xs font-bold tracking-[0.2em] text-ink/60 uppercase">
                        {it.label}
                      </dt>
                      <dd className="mt-1">
                        <span className="font-serif text-2xl leading-tight text-ink">
                          {it.value}
                        </span>
                        {it.note && (
                          <span className="mt-1 block text-xs leading-relaxed text-ink-soft">
                            {it.note}
                          </span>
                        )}
                      </dd>
                    </div>
                  </div>
                ))}
              </dl>

              {/* Ações rápidas com áreas de toque confortáveis no celular */}
              {(venue.mapsUrl || venue.menuUrl || venue.instagramUrl) && (
                <div className="relative mt-7 grid gap-2.5 border-t border-dashed border-brick/20 pt-6 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-3">
                  {venue.mapsUrl && (
                    <a
                      href={venue.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost min-h-11 px-5 text-sm"
                    >
                      Abrir rota no Maps ↗
                    </a>
                  )}
                  {venue.instagramUrl && (
                    <a
                      href={venue.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost min-h-11 px-5 text-sm"
                    >
                      Instagram {venue.handle} ↗
                    </a>
                  )}
                </div>
              )}

              {/* Mapa incorporado com moldura artesanal */}
              {venue.mapsEmbedUrl && (
                <div className="relative mt-6 overflow-hidden rounded-xl border border-ink/15 bg-paper shadow-inner">
                  <iframe
                    src={venue.mapsEmbedUrl}
                    title={`Localização do ${venue.name}`}
                    className="block h-56 w-full border-0 sm:h-68"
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
