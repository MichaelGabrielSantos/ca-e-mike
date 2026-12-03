import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { GiftRegistry } from '@/components/gifts/GiftRegistry';

export function Gifts() {
  const { gifts } = wedding;
  return (
    <section id="presentes" className="section scroll-mt-14 py-12 sm:py-18">
      <div className="mx-auto max-w-xl text-center" data-reveal>
        <Doodle name="gift" draw className="mx-auto h-8 w-8 text-ink/45" />
        <h2 className="mt-2 font-serif text-2xl leading-tight text-ink sm:text-3xl">
          {gifts.title}
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[0.95rem] leading-relaxed text-ink-soft">
          {gifts.text}
        </p>

        <GiftRegistry
          buttonLabel={gifts.button}
          emptyText={gifts.emptyText}
          externalListUrl={gifts.externalListUrl}
        />
      </div>
    </section>
  );
}
