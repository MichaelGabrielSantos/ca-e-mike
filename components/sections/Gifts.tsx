import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { GiftToggle } from '@/components/gifts/GiftToggle';

export function Gifts() {
  const { gifts } = wedding;
  return (
    <section id="presentes" className="section scroll-mt-4 py-16 sm:py-20">
      <div className="mx-auto max-w-lg text-center" data-reveal>
        <Doodle name="gift" draw className="mx-auto h-10 w-10 text-brick/80" />
        <h2 className="mt-3 font-serif text-3xl leading-tight text-ink sm:text-4xl">{gifts.title}</h2>
        <p className="mt-4 text-[1rem] leading-relaxed text-ink-soft">{gifts.text}</p>

        <GiftToggle label={gifts.button}>
          {gifts.items.length === 0 && !gifts.externalListUrl ? (
            <p className="font-hand text-2xl text-brick/80">{gifts.emptyText}</p>
          ) : (
            <div className="space-y-3 text-left">
              {gifts.items.map((g) => (
                <a
                  key={g.url}
                  href={g.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center justify-between gap-4 rounded-xl border border-ink/12 bg-[#fdf8f1] px-4 py-3.5 transition-colors hover:border-brick/50"
                >
                  <span>
                    <span className="block font-semibold text-ink">{g.title}</span>
                    {g.description && <span className="block text-sm text-ink/60">{g.description}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-sm text-ink/60">
                    {g.priceLabel}
                    <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">↗</span>
                  </span>
                </a>
              ))}
              {gifts.externalListUrl && (
                <div className="pt-2 text-center">
                  <a href={gifts.externalListUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-brick underline decoration-wavy underline-offset-4">
                    Ver a lista completa ↗
                  </a>
                </div>
              )}
            </div>
          )}
        </GiftToggle>
      </div>
    </section>
  );
}

