import type { CSSProperties } from "react";
import { wedding } from "@/content/wedding";
import { PRICING, formatBRL } from "@/lib/rsvp";
import { Doodle, TornEdge } from "@/components/ui/Doodles";

function renderWithBoldComanda(text: string) {
  const parts = text.split(/(comanda individual)/gi);
  return parts.map((part, i) =>
    part.toLowerCase() === "comanda individual" ? (
      <strong key={i} className="font-semibold text-ink">
        {part}
      </strong>
    ) : (
      part
    ),
  );
}

export function DinnerInfo() {
  const { dinnerInfo, couple } = wedding;
  const [p1, p2] = dinnerInfo.paragraphs;

  return (
    <section id="jantar" className="relative scroll-mt-14">
      <TornEdge className="text-paper" />
      <div
        className="bg-paper px-5 pt-14 pb-20 sm:px-8 sm:pt-20 sm:pb-26"
        style={{ backgroundImage: "inherit" }}
      >
        <div className="mx-auto max-w-2xl">
          <div className="text-center" data-reveal>
            <p className="eyebrow">{dinnerInfo.eyebrow}</p>
            <h2 className="title mt-2">{dinnerInfo.title}</h2>
          </div>

          {/* Bilhete em folha de caderno pautada explicando funcionamento e valores */}
          <article
            className="relative mx-auto mt-10 rotate-[0.8deg] bg-[#fbf5ec] px-6 pt-10 pb-12 shadow-[0_16px_36px_-16px_rgb(52_37_31/0.4)] sm:mt-12 sm:px-12 sm:pt-12 sm:pb-14"
            style={
              {
                "--r": "0.8deg",
                backgroundImage:
                  "repeating-linear-gradient(180deg, transparent 0 31px, rgb(112 44 43 / 0.09) 31px 32px), linear-gradient(90deg, transparent 0 2.25rem, rgb(168 61 48 / 0.2) 2.25rem calc(2.25rem + 1px), transparent calc(2.25rem + 1px))",
                backgroundPosition: "0 14px, 0 0",
                borderRadius: "3px 3px 6px 4px",
              } as CSSProperties
            }
            data-reveal
          >
            <span className="tape -top-3 left-1/2 -translate-x-1/2 rotate-2" />

            <div className="space-y-5 pl-4 text-[1.0625rem] leading-[1.85] text-ink sm:pl-6 sm:text-lg">
              <p>{renderWithBoldComanda(p1)}</p>

              {/* Quadro claro do Jantar Completo */}
              <div
                className="my-7 rounded-xl border border-dashed border-brick/30 bg-cream/75 px-5 py-5"
                role="group"
                aria-label="Valor do jantar completo por pessoa"
              >
                <p className="font-serif text-xl text-ink">
                  Valor do jantar completo por pessoa:
                </p>

                {/* Itens inclusos no valor do jantar */}
                <div className="mt-2.5 mb-4 flex flex-wrap gap-2">
                  {dinnerInfo.includedItems.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#fbf5ec] px-3 py-1 text-xs font-semibold text-wine ring-1 ring-brick/20"
                    >
                      <span className="text-brick" aria-hidden="true">
                        ✓
                      </span>
                      {item}
                    </span>
                  ))}
                </div>

                <PriceRow
                  label="Adultos"
                  detail={dinnerInfo.adultsDetail}
                  value={formatBRL(PRICING.adult)}
                />
                <PriceRow
                  label={dinnerInfo.kidsLabel}
                  detail={dinnerInfo.kidsDetail}
                  subdetail={dinnerInfo.kidsMenuNote}
                  value={formatBRL(PRICING.child)}
                />
                <PriceRow
                  label={dinnerInfo.freeKidsLabel}
                  detail={dinnerInfo.freeKidsDetail}
                  value={dinnerInfo.freeKidsValue}
                  highlight
                />
              </div>

              <p>{p2}</p>

              <p className="relative font-serif text-[1.45rem] leading-snug text-wine italic sm:text-[1.65rem]">
                {dinnerInfo.closing}
                <Doodle
                  name="heartFilled"
                  className="ml-1.5 inline-block h-5 w-5 align-[-0.1em] text-brick not-italic"
                />
              </p>
            </div>

            <p className="font-hand mt-6 pr-2 text-right text-3xl text-brick">
              com carinho, {couple.signature}
            </p>

            {/* Pílula na borda inferior do bilhete convidando para a confirmação logo abaixo */}
            <div className="absolute inset-x-0 -bottom-5 flex justify-center px-4">
              <a
                href="#rsvp"
                className="inline-flex items-center gap-2.5 rounded-full border border-brick/30 bg-[#fdf8f1] px-5 py-2.5 text-xs font-semibold whitespace-nowrap text-ink shadow-[0_10px_24px_-8px_rgb(52_37_31/0.42)] transition-all hover:-translate-y-0.5 hover:border-brick hover:text-brick sm:text-sm"
              >
                <span>{dinnerInfo.ctaLabel}</span>
                <span
                  className="grid h-6 w-6 place-items-center rounded-full bg-brick text-cream"
                  aria-hidden="true"
                >
                  <svg
                    viewBox="0 0 16 16"
                    className="anim-nudge h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M8 3v10M4 9l4 4 4-4" />
                  </svg>
                </span>
              </a>
            </div>
          </article>
        </div>
      </div>
      <TornEdge flip className="text-paper" />
    </section>
  );
}

function PriceRow({
  label,
  detail,
  subdetail,
  value,
  highlight = false,
}: {
  label: string;
  detail: string;
  subdetail?: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <div className="min-w-0 flex-1">
        <div>
          <span className="font-semibold text-ink">{label}</span>
          <span className="ml-2 text-xs text-ink/60 sm:text-sm">{detail}</span>
        </div>
        {subdetail && (
          <p className="mt-0.5 text-xs leading-relaxed text-ink/65">
            {subdetail}
          </p>
        )}
      </div>
      <span
        className={`shrink-0 font-serif tabular-nums ${
          highlight ? "text-xl text-brick sm:text-2xl" : "text-2xl text-ink"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
