import { wedding } from '@/content/wedding';
import { Doodle, TornEdge } from '@/components/ui/Doodles';
import { RsvpForm } from '@/components/rsvp/RsvpForm';

export function Rsvp() {
  const { rsvp } = wedding;
  return (
    <section id="rsvp" className="relative scroll-mt-14">
      <TornEdge className="text-paper" />
      <div className="section bg-paper py-18 sm:py-26" style={{ backgroundImage: 'inherit' }}>
        <div className="mx-auto max-w-xl">
          <div className="text-center" data-reveal>
            <p className="eyebrow">{rsvp.eyebrow}</p>
            <h2 className="title relative mt-2">{rsvp.title}</h2>
            <p className="lead mx-auto mt-4 max-w-lg">{rsvp.text}</p>
            {rsvp.deadline && (
              <p className="mt-3 inline-block rounded-full bg-cream/85 px-4 py-1 text-xs font-semibold text-wine ring-1 ring-brick/20">
                Pedimos a gentileza de confirmar até {rsvp.deadline}
              </p>
            )}
          </div>

          <div className="relative mt-9" data-reveal>
            <Doodle name="heart" draw className="pointer-events-none absolute -top-5 -left-2 z-10 h-9 w-9 -rotate-12 text-brick sm:-left-5" />
            <div
              className="relative rounded-2xl bg-cream px-5 py-7 shadow-[0_20px_44px_-22px_rgb(52_37_31/0.42)] ring-1 ring-ink/8 sm:px-9 sm:py-9"
              style={{ backgroundImage: 'inherit' }}
            >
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
      </div>
      <TornEdge flip className="text-paper" />
    </section>
  );
}
