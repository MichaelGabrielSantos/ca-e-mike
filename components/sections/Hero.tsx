import Image from 'next/image';
import type { CSSProperties } from 'react';
import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';
import { CutoutPhoto } from '@/components/ui/Photos';
import { HeroGuestSubheadline, HeroGuestTag } from '@/components/guest/PersonalizedBits';

const v = (vars: Record<string, string>) => vars as CSSProperties;

export function Hero() {
  const { hero, couple, date } = wedding;

  return (
    <header
      id="topo"
      className="relative flex min-h-[100svh] flex-col overflow-hidden px-5 pb-12 sm:px-8"
      style={{ paddingTop: 'max(env(safe-area-inset-top), 1.25rem)' }}
    >
      {/* Barra superior discreta: assinatura + data */}
      <div className="anim-fade mx-auto flex w-full max-w-6xl items-center justify-between text-ink/75">
        <span className="font-hand text-3xl text-brick">{couple.signature}</span>
        <span className="font-hand text-2xl text-wine/80">
          {date.isDefined ? (date.stampText ?? date.label) : date.pendingText}
        </span>
      </div>

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 pt-5 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:pt-2">
        {/* Coluna de texto */}
        <div className="relative z-10 order-2 text-center lg:order-1 lg:text-left">
          <div>
            <HeroGuestTag />
          </div>
          <p className="anim-fade relative inline-block" style={v({ '--d': '.08s' })}>
            <span className="font-hand block -rotate-2 text-[clamp(2.8rem,12vw,5.4rem)] leading-[0.9] text-brick">
              {hero.eyebrow}
            </span>
            <Doodle
              name="underline"
              draw
              delay={0.55}
              strokeWidth={2.4}
              className="absolute -bottom-2.5 left-[4%] h-3.5 w-[92%] -rotate-2 text-brick"
            />
          </p>

          <h1
            className="anim-fade mt-6 font-serif text-[clamp(2.65rem,10.5vw,5.25rem)] leading-[0.98] tracking-[-0.015em] text-ink sm:mt-7"
            style={v({ '--d': '.2s' })}
          >
            A gente vai{' '}
            <em className="relative whitespace-nowrap text-brick">
              casar!
              <Doodle
                name="heartFilled"
                className="anim-wiggle absolute -top-3 -right-6 h-6 w-6 text-brick sm:-right-8 sm:h-8 sm:w-8"
                style={v({ '--r': '12deg' })}
              />
            </em>
          </h1>

          <p className="anim-fade lead mx-auto mt-5 max-w-md lg:mx-0" style={v({ '--d': '.32s' })}>
            <HeroGuestSubheadline fallback={hero.subheadline} />
          </p>

          <div
            className="anim-fade mt-8 flex flex-col items-center gap-5 sm:flex-row sm:justify-center lg:justify-start"
            style={v({ '--d': '.45s' })}
          >
            <DateStamp />
            <a href="#historia" className="btn-ghost group">
              {hero.cta}
              <svg
                viewBox="0 0 20 20"
                className="anim-nudge h-4 w-4"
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
          {date.isDefined && <p className="sr-only">Data: {date.label}</p>}
        </div>

        {/* Composição visual com a colagem artesanal de infância */}
        <div className="relative order-1 mx-auto w-full max-w-[min(24.5rem,90vw)] lg:order-2 lg:max-w-[28.5rem]">
          {hero.poster?.src ? (
            <figure
              className="anim-drop relative mx-auto rotate-[-1.4deg] rounded-[6px_10px_8px_12px] bg-[#fdead5] p-2 shadow-[0_2px_4px_rgb(52_37_31/0.12),0_22px_48px_-16px_rgb(52_37_31/0.38)] ring-1 ring-ink/10 transition-transform duration-500 ease-[var(--ease-paper)] hover:rotate-[-0.4deg] sm:p-2.5"
              style={v({ '--r': '-1.4deg', '--d': '.12s' })}
            >
              {/* Fitas adesivas estilo scrapbook */}
              <span className="tape -top-3 left-7 -rotate-6" />
              <span className="tape -top-3 right-7 rotate-[5deg]" />

              <div className="relative overflow-hidden rounded-[4px]">
                <Image
                  src={hero.poster.src}
                  alt={hero.poster.alt}
                  width={hero.poster.width}
                  height={hero.poster.height}
                  priority
                  sizes="(min-width: 1024px) 440px, (min-width: 640px) 390px, 88vw"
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
              <div className="anim-drop relative z-10 -mr-3" style={v({ '--r': '-6deg', '--d': '.15s' })}>
                <CutoutPhoto photo={hero.photos.first} variant="a" priority sizes="(min-width: 1024px) 240px, 46vw" />
                <HandNote text={hero.photos.first.caption} side="left" />
              </div>
              <div className="anim-drop relative -ml-3 mb-6" style={v({ '--r': '5deg', '--d': '.3s' })}>
                <CutoutPhoto photo={hero.photos.second} variant="b" priority sizes="(min-width: 1024px) 240px, 46vw" />
                <HandNote text={hero.photos.second.caption} side="right" />
              </div>
              <span
                className="anim-fade font-hand pointer-events-none absolute top-[38%] left-1/2 z-20 -translate-x-1/2 text-6xl text-brick sm:text-7xl"
                style={v({ '--d': '.6s' })}
                aria-hidden="true"
              >
                &amp;
              </span>
            </div>
          )}

          {/* Pequenos corações e rabiscos ao redor do cartão */}
          <Doodle
            name="heart"
            draw
            delay={0.65}
            className="anim-wiggle pointer-events-none absolute -top-4 -left-3 h-8 w-8 text-brick sm:-left-6 sm:h-9 sm:w-9"
            style={v({ '--r': '-14deg' })}
          />
          <Doodle
            name="sparkle"
            draw
            delay={0.85}
            className="pointer-events-none absolute top-[18%] -right-4 h-7 w-7 text-wine sm:-right-7"
          />
          <Doodle
            name="heartFilled"
            className="anim-wiggle pointer-events-none absolute -bottom-3 -left-2 h-5 w-5 text-brick/85 sm:-left-5"
            style={v({ '--r': '15deg', '--d': '.6s' })}
          />
          <Doodle
            name="heart"
            draw
            delay={1.0}
            className="anim-wiggle pointer-events-none absolute right-2 -bottom-5 h-7 w-7 text-brick"
            style={v({ '--r': '10deg', '--d': '1s' })}
          />
        </div>
      </div>

      {/* Indicador visual animado convidando a descer a tela */}
      <a
        href="#historia"
        aria-label="Role para ver o convite completo"
        className="anim-fade group mx-auto mt-6 flex flex-col items-center gap-1.5 text-ink/65 transition-colors hover:text-brick lg:mt-3"
        style={v({ '--d': '.65s' })}
      >
        <span className="font-hand text-xl text-brick">desça para abrir o convite</span>
        <span className="relative flex h-9 w-5 items-start justify-center rounded-full border-[1.75px] border-brick/65 p-1">
          <span className="anim-scroll-wheel h-2 w-1 rounded-full bg-brick" />
        </span>
        <span className="flex flex-col items-center -space-y-2 text-brick" aria-hidden="true">
          <svg viewBox="0 0 16 10" className="anim-chevron-1 h-3 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M2 2l6 6 6-6" />
          </svg>
          <svg viewBox="0 0 16 10" className="anim-chevron-2 h-3 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M2 2l6 6 6-6" />
          </svg>
        </span>
      </a>
    </header>
  );
}

function HandNote({ text, side }: { text?: string; side: 'left' | 'right' }) {
  if (!text) return null;
  const left = side === 'left';
  return (
    <span
      className={`font-hand pointer-events-none absolute z-20 flex items-end gap-0.5 text-2xl text-brick sm:text-[1.7rem] ${
        left ? '-top-7 left-0 flex-row' : '-top-9 right-1 flex-row-reverse'
      }`}
      aria-hidden="true"
    >
      <span className={left ? '-rotate-6' : 'rotate-6'}>{text}</span>
      <Doodle name={left ? 'arrow' : 'arrowLeft'} draw delay={0.9} strokeWidth={2} className="h-8 w-8 translate-y-4" />
    </span>
  );
}

function DateStamp() {
  const { date } = wedding;
  return (
    <div
      className="relative grid h-[6.75rem] w-[6.75rem] shrink-0 -rotate-[7deg] place-items-center rounded-full border-2 border-brick bg-[#fdead5]/60 text-center text-brick"
      style={{ boxShadow: 'inset 0 0 0 4px var(--color-cream), inset 0 0 0 5.5px rgb(168 61 48 / 0.55)' }}
    >
      <div>
        <span className="block text-[0.6rem] font-bold tracking-[0.22em] uppercase opacity-80">save the date</span>
        <span className="font-hand mt-0.5 block px-1 text-[1.45rem] leading-[0.95]">
          {date.isDefined ? (date.stampText ?? date.label) : date.pendingText}
        </span>
        <Doodle name="heartFilled" className="mx-auto mt-1 h-3.5 w-3.5" />
      </div>
    </div>
  );
}
