import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { GiftRegistry } from '@/components/gifts/GiftRegistry';

/**
 * Lista de presentes. Não fica no site principal: é usada só na página
 * separada /presentes, enviada a quem pede a lista.
 */
export function Gifts() {
  const { gifts, couple } = wedding;
  return (
    <section id="presentes" className="section scroll-mt-14 py-10 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <header className="mx-auto max-w-xl text-center">
          <Doodle name="gift" draw className="mx-auto h-9 w-9 text-brick/70" />
          <p className="eyebrow mt-2">{gifts.eyebrow}</p>
          <h1 className="title mt-1">{gifts.title}</h1>
        </header>

        {/* Recado antes da lista: não é obrigatório */}
        <div className="relative mx-auto mt-6 max-w-xl rounded-2xl bg-[#fbf5ec] px-5 py-5 text-left shadow-[0_18px_40px_-26px_rgb(52_37_31/0.45)] ring-1 ring-ink/8 sm:px-7 sm:py-6">
          <p className="font-serif text-xl leading-snug text-ink">{gifts.text}</p>
          <p className="mt-3 text-[0.95rem] leading-relaxed text-ink-soft">{gifts.note}</p>
          <p className="font-hand mt-3 text-right text-2xl text-brick">com carinho, {couple.signature}</p>
        </div>

        <ol className="mx-auto mt-5 grid max-w-xl gap-2 text-left text-sm text-ink/75 sm:grid-cols-3 sm:gap-3 sm:text-[0.8rem]">
          {gifts.steps.map((step, i) => (
            <li key={step} className="flex items-start gap-2.5 rounded-xl bg-cream/70 px-3 py-2.5 ring-1 ring-ink/6">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brick text-xs font-bold text-cream">
                {i + 1}
              </span>
              <span className="leading-snug">{step}</span>
            </li>
          ))}
        </ol>

        <GiftRegistry
          emptyText={gifts.emptyText}
          externalListUrl={gifts.externalListUrl}
          messagePrompt={gifts.messagePrompt}
        />
      </div>
    </section>
  );
}
