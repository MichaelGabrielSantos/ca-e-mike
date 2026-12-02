import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { GiftRegistry } from '@/components/gifts/GiftRegistry';

export function Gifts() {
  const { gifts } = wedding;
  return (
    <section id="presentes" className="section scroll-mt-16 py-14 sm:py-20">
      <div className="mx-auto max-w-xl text-center" data-reveal>
        <Doodle name="gift" draw className="mx-auto h-8 w-8 text-ink/45" />
        <h2 className="mt-2 font-serif text-2xl leading-tight text-ink sm:text-3xl">
          {gifts.title}
        </h2>
        <div className="mx-auto mt-3.5 space-y-3 text-[0.95rem] leading-relaxed text-ink-soft">
          {gifts.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        <GiftRegistry
          buttonLabel={gifts.button}
          emptyText={gifts.emptyText}
          externalListUrl={gifts.externalListUrl}
        />
      </div>
    </section>
  );
}
