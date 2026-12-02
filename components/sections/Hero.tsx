import Image from "next/image";
import type { CSSProperties } from "react";
import { wedding } from "@/content/wedding";
import { Doodle } from "@/components/ui/Doodles";
import { CutoutPhoto } from "@/components/ui/Photos";
import {
  HeroGuestSubheadline,
  HeroGuestTag,
} from "@/components/guest/PersonalizedBits";

const v = (vars: Record<string, string>) => vars as CSSProperties;

export function Hero() {
  const { hero, couple, date, venue } = wedding;

  return (
    <header
      id="topo"
      className="relative flex min-h-[calc(100svh-3.25rem)] flex-col justify-center overflow-hidden px-5 py-8 sm:px-8 sm:py-12"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-7 lg:grid-cols-[1.04fr_0.96fr] lg:gap-14">
        {/* Coluna de texto e ações imediatas */}
        <div className="relative z-10 order-2 text-center lg:order-1 lg:text-left">
          <div>
            <HeroGuestTag />
          </div>

          <p
            className="anim-fade relative inline-block"
            style={v({ "--d": ".06s" })}
          >
            <span className="font-hand block -rotate-2 text-[clamp(2.5rem,10.5vw,4.8rem)] leading-[0.9] text-brick">
              {hero.eyebrow}
            </span>
            <Doodle
              name="underline"
              draw
              delay={0.5}
              strokeWidth={2.4}
              className="absolute -bottom-2 left-[4%] h-3 w-[92%] -rotate-2 text-brick"
            />
          </p>

          <h1
            className="anim-fade mt-5 font-serif text-[clamp(2.45rem,9.5vw,5rem)] leading-[0.98] tracking-[-0.015em] text-ink sm:mt-6"
            style={v({ "--d": ".16s" })}
          >
            A gente vai{" "}
            <em className="relative whitespace-nowrap text-brick">
              casar!
              <Doodle
                name="heartFilled"
                className="anim-wiggle absolute -top-2.5 -right-5 h-5 w-5 text-brick sm:-right-7 sm:h-7 sm:w-7"
                style={v({ "--r": "12deg" })}
              />
            </em>
          </h1>

          <p
            className="anim-fade lead mx-auto mt-4 max-w-md lg:mx-0"
            style={v({ "--d": ".26s" })}
          >
            <HeroGuestSubheadline fallback={hero.subheadline} />
          </p>

          {/* Síntese imediata de Quando & Onde (visível em poucos segundos no celular) */}
          <div
            className="anim-fade mx-auto mt-5 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl border border-dashed border-brick/35 bg-[#fbf5ec]/90 px-4 py-2.5 text-sm text-ink shadow-2xs lg:justify-start"
            style={v({ "--d": ".34s" })}
          >
            <span className="font-semibold text-brick">{date.shortDate}</span>
            <span aria-hidden="true" className="text-ink/30">
              •
            </span>
            <span>
              Jantar no <strong>{venue.name}</strong> ({venue.cityShort})
            </span>
          </div>

          {/* Caminhos diretos: Confirmar presença ou explorar detalhes */}
          <div
            className="anim-fade mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center lg:justify-start"
            style={v({ "--d": ".42s" })}
          >
            <a href="#rsvp" className="btn-primary">
              {hero.primaryCta}
              <span aria-hidden="true">→</span>
            </a>
            <a href="#resumo" className="btn-ghost">
              {hero.secondaryCta}
              <svg
                viewBox="0 0 20 20"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M10 3.5c-.2 4.4-.1 8.8.2 13M5 11.5c1.8 1.7 3.4 3.4 5.2 5.2 1.6-1.9 3.2-3.6 4.9-5.2" />
              </svg>
            </a>
          </div>

          <p
            className="anim-fade mt-6 font-serif text-lg text-wine/85 italic"
            style={v({ "--d": ".5s" })}
          >
            {hero.tagline}
          </p>
        </div>

        {/* Composição visual com a colagem artesanal de infância */}
        <div className="relative order-1 mx-auto w-full max-w-[min(21rem,82vw)] sm:max-w-[24rem] lg:order-2 lg:max-w-[27.5rem]">
          {hero.poster?.src ? (
            <figure
              className="anim-drop relative mx-auto rotate-[-1.4deg] rounded-[6px_10px_8px_12px] bg-[#fdead5] p-2 shadow-[0_2px_4px_rgb(52_37_31/0.12),0_22px_48px_-16px_rgb(52_37_31/0.38)] ring-1 ring-ink/10 transition-transform duration-500 ease-[var(--ease-paper)] hover:rotate-[-0.4deg] sm:p-2.5"
              style={v({ "--r": "-1.4deg", "--d": ".1s" })}
            >
              <span className="tape -top-3 left-7 -rotate-6" />
              <span className="tape -top-3 right-7 rotate-[5deg]" />

              <div className="relative overflow-hidden rounded-[4px]">
                <Image
                  src={hero.poster.src}
                  alt={hero.poster.alt}
                  width={hero.poster.width}
                  height={hero.poster.height}
                  priority
                  sizes="(min-width: 1024px) 430px, (min-width: 640px) 380px, 82vw"
                  className="block h-auto w-full select-none"
                />
              </div>

              <figcaption className="font-hand mt-1.5 flex items-center justify-between px-2 text-xl text-wine/85">
                <span>pequenos {couple.signature.toLowerCase()}</span>
                <span aria-hidden="true">♥</span>
              </figcaption>
            </figure>
          ) : (
            <div className="relative grid grid-cols-2 items-end pt-6">
              <div
                className="anim-drop relative z-10 -mr-3"
                style={v({ "--r": "-6deg", "--d": ".15s" })}
              >
                <CutoutPhoto
                  photo={hero.photos.first}
                  variant="a"
                  priority
                  sizes="(min-width: 1024px) 240px, 46vw"
                />
              </div>
              <div
                className="anim-drop relative -ml-3 mb-6"
                style={v({ "--r": "5deg", "--d": ".3s" })}
              >
                <CutoutPhoto
                  photo={hero.photos.second}
                  variant="b"
                  priority
                  sizes="(min-width: 1024px) 240px, 46vw"
                />
              </div>
            </div>
          )}

          {/* Pequenos corações e rabiscos sutis */}
          <Doodle
            name="heart"
            draw
            delay={0.65}
            className="pointer-events-none absolute -top-3 -left-3 h-7 w-7 -rotate-12 text-brick sm:-left-5 sm:h-8 sm:w-8"
          />
          <Doodle
            name="sparkle"
            draw
            delay={0.85}
            className="pointer-events-none absolute top-[18%] -right-3 h-6 w-6 text-wine sm:-right-6"
          />
          <Doodle
            name="heartFilled"
            className="pointer-events-none absolute right-2 -bottom-4 h-5 w-5 rotate-12 text-brick/80"
          />
        </div>
      </div>
    </header>
  );
}
