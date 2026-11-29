import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { GiftRegistry } from '@/components/gifts/GiftRegistry';

export function Gifts() {
  const { gifts } = wedding;
  return (
    <section id="presentes" className="section scroll-mt-4 py-16 sm:py-20">
      <div className="mx-auto max-w-2xl text-center" data-reveal>
        <Doodle name="gift" draw className="mx-auto h-10 w-10 text-brick/80" />
        <h2 className="mt-3 font-serif text-3xl leading-tight text-ink sm:text-4xl">{gifts.title}</h2>
        <p className="mx-auto mt-4 max-w-lg text-[1rem] leading-relaxed text-ink-soft">{gifts.text}</p>

        <GiftRegistry emptyText={gifts.emptyText} externalListUrl={gifts.externalListUrl} />
      </div>
    </section>
  );
}
