import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { RsvpForm } from '@/components/rsvp/RsvpForm';

export function Rsvp() {
  const { rsvp } = wedding;
  return (
    <section id="rsvp" className="section scroll-mt-14 py-14 sm:py-22">
      <div className="mx-auto max-w-xl">
        <div className="text-center" data-reveal>
          <p className="eyebrow">{rsvp.eyebrow}</p>
          <h2 className="title relative mt-2">{rsvp.title}</h2>
          <p className="lead mx-auto mt-3 max-w-md">{rsvp.text}</p>
          <a
            href="#jantar"
            className="mt-2 inline-block text-xs font-semibold text-brick underline decoration-wavy underline-offset-4 hover:text-wine"
          >
            Antes de confirmar, veja como funciona o jantar ↑
          </a>
          {rsvp.deadline && (
            <p className="mt-3 inline-block rounded-full bg-paper px-4 py-1 text-xs font-semibold text-wine ring-1 ring-brick/20">
              Pedimos a gentileza de confirmar até {rsvp.deadline}
            </p>
          )}
        </div>

        <div className="relative mt-8" data-reveal>
          <Doodle
            name="heart"
            draw
            className="pointer-events-none absolute -top-5 -left-2 z-10 h-9 w-9 -rotate-12 text-brick sm:-left-5"
          />
          <div className="relative rounded-2xl bg-[#fbf5ec] px-5 py-7 shadow-[0_20px_44px_-22px_rgb(52_37_31/0.38)] ring-1 ring-ink/8 sm:px-9 sm:py-9">
            <RsvpForm
              copy={{
                successYes: rsvp.successYes,
                successNo: rsvp.successNo,
                closedText: rsvp.closedText,
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
