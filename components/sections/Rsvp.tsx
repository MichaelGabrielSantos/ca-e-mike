import { wedding } from '@/content/wedding';
import { Doodle, TornEdge } from '@/components/ui/Doodles';
import { RsvpForm } from '@/components/rsvp/RsvpForm';

export function Rsvp() {
  const { rsvp } = wedding;
  return (
    <section id="rsvp" className="relative scroll-mt-2">
      <TornEdge className="text-paper" />
      <div className="section bg-paper" style={{ backgroundImage: 'inherit' }}>
        <div className="mx-auto max-w-xl">
          <div className="text-center" data-reveal>
            <p className="eyebrow">confirmação de presença</p>
            <h2 className="title relative mt-2">
              {rsvp.title}
            </h2>
            <p className="lead mx-auto mt-4 max-w-md">{rsvp.text}</p>
          </div>

          <div className="relative mt-10" data-reveal>
            <Doodle name="heart" draw className="absolute -top-6 -left-2 z-10 h-10 w-10 -rotate-12 text-brick sm:-left-6" />
            <Doodle name="sparkle" draw delay={0.3} className="absolute -right-1 -bottom-5 z-10 h-8 w-8 text-wine sm:-right-5" />
            <div className="relative rounded-[1.75rem] bg-cream px-5 py-8 shadow-[0_24px_50px_-24px_rgb(52_37_31/0.45)] sm:px-9 sm:py-10" style={{ backgroundImage: 'inherit' }}>
              <RsvpForm copy={{ successYes: rsvp.successYes, successNo: rsvp.successNo, closedText: rsvp.closedText }} />
            </div>
          </div>
        </div>
      </div>
      <TornEdge flip className="text-paper" />
    </section>
  );
}

