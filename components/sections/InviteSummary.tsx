import { wedding } from "@/content/wedding";
import { PRICING, formatBRL } from "@/lib/rsvp";
import { Doodle, TornEdge } from "@/components/ui/Doodles";

export function InviteSummary() {
  const { summary, date, venue } = wedding;

  return (
    <section
      id="resumo"
      aria-label="Resumo do convite"
      className="relative scroll-mt-16"
    >
      <TornEdge className="text-paper" />
      <div
        className="bg-paper px-5 py-14 sm:px-8 sm:py-20"
        style={{ backgroundImage: "inherit" }}
      >
        <div className="mx-auto max-w-4xl">
          <div className="mx-auto max-w-xl text-center" data-reveal>
            <p className="eyebrow">{summary.eyebrow}</p>
            <h2 className="mt-1 font-serif text-3xl leading-tight text-ink sm:text-4xl">
              {summary.title}
            </h2>
            <p className="mt-3 text-[1rem] leading-relaxed text-ink-soft">
              {summary.subtitle}
            </p>
          </div>

          <div
            className="relative mt-9 rounded-2xl bg-[#fbf5ec] p-5 shadow-[0_14px_34px_-16px_rgb(52_37_31/0.35)] ring-1 ring-ink/8 sm:p-8"
            data-reveal
          >
            <span className="tape -top-3 left-1/2 -translate-x-1/2 -rotate-1" />

            <dl className="grid gap-6 sm:grid-cols-3 sm:gap-5">
              <div className="flex items-start gap-3.5 sm:flex-col sm:items-center sm:text-center">
                <Doodle
                  name="calendar"
                  className="h-8 w-8 shrink-0 text-brick"
                />
                <div>
                  <dt className="text-xs font-bold tracking-[0.18em] text-ink/55 uppercase">
                    Quando
                  </dt>
                  <dd className="mt-1">
                    <span className="block font-serif text-xl text-ink">
                      {date.shortDate}
                    </span>
                    <span className="block text-sm text-ink-soft">
                      {date.weekday} · {date.time}
                    </span>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3.5 border-t border-dashed border-ink/12 pt-5 sm:flex-col sm:items-center sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5 sm:text-center">
                <Doodle name="pin" className="h-8 w-8 shrink-0 text-brick" />
                <div>
                  <dt className="text-xs font-bold tracking-[0.18em] text-ink/55 uppercase">
                    Onde
                  </dt>
                  <dd className="mt-1">
                    <span className="block font-serif text-xl text-ink">
                      Restaurante {venue.name}
                    </span>
                    <span className="block text-sm text-ink-soft">
                      {venue.cityShort}
                    </span>
                    <a
                      href="#grande-dia"
                      className="mt-1 inline-block text-xs font-semibold text-brick underline decoration-wavy underline-offset-3 hover:text-wine"
                    >
                      Ver endereço e mapa ↓
                    </a>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3.5 border-t border-dashed border-ink/12 pt-5 sm:flex-col sm:items-center sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5 sm:text-center">
                <Doodle name="heart" className="h-8 w-8 shrink-0 text-brick" />
                <div>
                  <dt className="text-xs font-bold tracking-[0.18em] text-ink/55 uppercase">
                    Formato
                  </dt>
                  <dd className="mt-1">
                    <span className="block font-serif text-xl text-ink">
                      Jantar com comanda individual
                    </span>
                    <span className="block text-sm text-ink-soft">
                      {formatBRL(PRICING.adult)} adulto ·{" "}
                      {formatBRL(PRICING.child)} criança (menu completo pago ao
                      restaurante)
                    </span>
                    <a
                      href="#almoco"
                      className="mt-1 inline-block text-xs font-semibold text-brick underline decoration-wavy underline-offset-3 hover:text-wine"
                    >
                      Entender como funciona ↓
                    </a>
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-7 flex flex-col items-center justify-between gap-3 border-t border-dashed border-ink/12 pt-5 sm:flex-row">
              <p className="text-center text-sm text-ink-soft sm:text-left">
                Precisamos confirmar os lugares com antecedência junto ao
                restaurante.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#historia"
                  className="text-sm font-semibold text-ink/70 underline-offset-4 hover:text-brick hover:underline"
                >
                  Ler nossa história ↓
                </a>
                <a href="#rsvp" className="btn-primary min-h-11 px-5 text-sm">
                  Confirmar presença →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
      <TornEdge flip className="text-paper" />
    </section>
  );
}
