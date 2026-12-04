import { wedding } from '@/content/wedding';
import { PRICING, formatBRL } from '@/lib/rsvp';
import { Doodle, TornEdge } from '@/components/ui/Doodles';

export function InviteSummary() {
  const { summary, date, venue } = wedding;

  return (
    <section id="essencial" aria-label="Informações importantes" className="relative scroll-mt-14">
      <TornEdge className="text-paper" />
      <div className="bg-paper px-5 py-12 sm:px-8 sm:py-18" style={{ backgroundImage: 'inherit' }}>
        <div className="mx-auto max-w-4xl">
          <div className="text-center" data-reveal>
            <p className="eyebrow">{summary.eyebrow}</p>
            <h2 className="mt-1 font-serif text-3xl leading-tight text-ink sm:text-4xl">
              {summary.title}
            </h2>
          </div>

          <dl className="mt-8 grid gap-3.5 sm:grid-cols-2 sm:gap-4" data-reveal>
            {/* Card 1: Data e Horário */}
            <div className="flex items-start gap-3.5 rounded-2xl bg-[#fbf5ec] p-4 shadow-2xs ring-1 ring-ink/6 sm:p-5">
              <Doodle name="calendar" className="mt-0.5 h-8 w-8 shrink-0 text-brick" />
              <div>
                <dt className="text-xs font-bold tracking-[0.18em] text-ink/55 uppercase">Data e horário</dt>
                <dd className="mt-1">
                  <span className="block font-serif text-xl text-ink">
                    {date.weekday}, {date.shortDate}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-soft">Das {date.time}</span>
                </dd>
              </div>
            </div>

            {/* Card 2: Endereço */}
            <div className="flex items-start gap-3.5 rounded-2xl bg-[#fbf5ec] p-4 shadow-2xs ring-1 ring-ink/6 sm:p-5">
              <Doodle name="pin" className="mt-0.5 h-8 w-8 shrink-0 text-brick" />
              <div>
                <dt className="text-xs font-bold tracking-[0.18em] text-ink/55 uppercase">Local</dt>
                <dd className="mt-1">
                  <span className="block font-serif text-xl text-ink">Restaurante {venue.name}</span>
                  <span className="mt-0.5 block text-sm text-ink-soft">{venue.address}</span>
                  <a
                    href="#grande-dia"
                    className="mt-1.5 inline-block text-xs font-semibold text-brick underline decoration-wavy underline-offset-3 hover:text-wine"
                  >
                    Ver mapa e dicas de traje ↓
                  </a>
                </dd>
              </div>
            </div>

            {/* Card 3: Formato e Comanda */}
            <div className="flex items-start gap-3.5 rounded-2xl bg-[#fbf5ec] p-4 shadow-2xs ring-1 ring-ink/6 sm:p-5">
              <Doodle name="heart" className="mt-0.5 h-8 w-8 shrink-0 text-brick" />
              <div>
                <dt className="text-xs font-bold tracking-[0.18em] text-ink/55 uppercase">Formato</dt>
                <dd className="mt-1">
                  <span className="block font-serif text-xl text-ink">Jantar com comanda individual</span>
                  <span className="mt-0.5 block text-sm text-ink-soft">
                    Cada convidado paga o próprio jantar diretamente ao restaurante.
                  </span>
                  <a
                    href="#celebrar"
                    className="mt-1.5 inline-block text-xs font-semibold text-brick underline decoration-wavy underline-offset-3 hover:text-wine"
                  >
                    Como queremos celebrar ↓
                  </a>
                </dd>
              </div>
            </div>

            {/* Card 4: Valores e Menu */}
            <div className="flex items-start gap-3.5 rounded-2xl bg-[#fbf5ec] p-4 shadow-2xs ring-1 ring-ink/6 sm:p-5">
              <Doodle name="sparkle" className="mt-0.5 h-8 w-8 shrink-0 text-brick" />
              <div>
                <dt className="text-xs font-bold tracking-[0.18em] text-ink/55 uppercase">Menu completo</dt>
                <dd className="mt-1">
                  <span className="block font-serif text-xl text-ink">
                    Adultos: {formatBRL(PRICING.adult)} · Crianças: {formatBRL(PRICING.child)}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-soft">
                    Inclui {summary.includedItems.join(', ').toLowerCase()}.
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-ink/70">
                    {summary.kidsMenuNote}
                  </span>
                  {venue.menuUrl && (
                    <a
                      href={venue.menuUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-block text-xs font-semibold text-brick underline decoration-wavy underline-offset-3 hover:text-wine"
                    >
                      Ver cardápio oficial ↗
                    </a>
                  )}
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </div>
      <TornEdge flip className="text-paper" />
    </section>
  );
}
