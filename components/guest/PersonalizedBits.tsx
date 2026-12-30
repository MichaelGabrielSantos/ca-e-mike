'use client';

import { useGuest } from './GuestContext';

/** Etiqueta de envelope personalizado no topo do Hero */
export function HeroGuestTag() {
  const { invite } = useGuest();
  if (!invite) return null;
  return (
    <div className="anim-fade mb-3 inline-flex items-center gap-2 rounded-full border border-dashed border-brick/40 bg-[#fdead5]/85 px-4 py-1.5 text-sm text-wine shadow-2xs">
      <span aria-hidden="true">💌</span>
      <span>
        Convite especial para <strong className="font-semibold text-ink">{invite.label}</strong>
      </span>
    </div>
  );
}

/** Subtítulo do Hero personalizado com o nome do convidado quando disponível */
export function HeroGuestSubheadline({ fallback }: { fallback: string }) {
  const { invite } = useGuest();
  if (!invite && !fallback) return null;
  return (
    <p className="anim-fade lead mx-auto mt-3.5 max-w-md lg:mx-0">
      {invite ? (
        <>
          <strong className="font-semibold text-ink">{invite.label}</strong>, queremos muito viver esse encontro com você.
        </>
      ) : (
        fallback
      )}
    </p>
  );
}

/** Selo no cartão de O Grande Dia */
export function BigDayGuestNote() {
  const { invite } = useGuest();
  if (!invite) return null;
  return (
    <p className="font-hand relative mb-5 text-center text-2xl text-brick sm:text-[1.65rem]">
      Esperamos você lá, {invite.label} ♥
    </p>
  );
}

/** Saudação personalizada no topo da carta de celebração */
export function ImportantInfoGuestGreeting() {
  const { invite } = useGuest();
  if (!invite) return null;
  return <p className="font-hand mb-3 text-3xl text-brick">Oi, {invite.label},</p>;
}

/**
 * Chamada principal do Hero, conforme a resposta do convidado:
 * sem resposta → cartão "falta só a sua confirmação"; com resposta → confirmação + alterar.
 */
export function HeroRsvpCta({ primary, secondary }: { primary: string; secondary: string }) {
  const { rsvpStatus, rsvpOpen } = useGuest();

  const infoLink = (
    <a href="#essencial" className="btn-ghost">
      {secondary}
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
  );

  if (rsvpStatus === 'yes' || rsvpStatus === 'no') {
    const yes = rsvpStatus === 'yes';
    return (
      <div id="hero-cta" className="mx-auto mt-6 max-w-md lg:mx-0">
        <div
          className={`rounded-2xl px-4 py-3.5 text-left ring-1 ${
            yes ? 'bg-emerald-50/90 ring-emerald-800/20' : 'bg-[#fbf5ec] ring-ink/12'
          }`}
        >
          <p className={`font-semibold ${yes ? 'text-emerald-900' : 'text-ink'}`}>
            {yes ? '✓ Presença confirmada! Que alegria ter você com a gente ♥' : 'Recebemos sua resposta. Vamos sentir sua falta ♥'}
          </p>
          <a href="#rsvp" className="mt-1 inline-block text-sm font-semibold text-brick underline underline-offset-4">
            {yes ? 'Ver ou alterar minha resposta' : 'Mudou de ideia? Alterar resposta'}
          </a>
        </div>
        <div className="mt-2.5 flex justify-center lg:justify-start">{infoLink}</div>
      </div>
    );
  }

  if (rsvpStatus === 'pending' && rsvpOpen) {
    return (
      <div id="hero-cta" className="mx-auto mt-6 max-w-md lg:mx-0">
        <div className="rounded-2xl bg-[#fbf5ec] p-4 text-left shadow-[0_14px_30px_-20px_rgb(52_37_31/0.5)] ring-1 ring-brick/30">
          <p className="flex items-center gap-2 text-sm font-semibold text-wine">
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brick/60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brick" />
            </span>
            Falta só a sua confirmação
          </p>
          <p className="mt-1 text-sm leading-relaxed text-ink-soft">
            Leva menos de 1 minuto, e é com ela que reservamos o seu lugar no restaurante.
          </p>
          <a id="hero-cta-button" href="#rsvp" className="btn-primary mt-3 w-full">
            {primary}
            <span aria-hidden="true">→</span>
          </a>
        </div>
        <div className="mt-2.5 flex justify-center lg:justify-start">{infoLink}</div>
      </div>
    );
  }

  // Carregando (ou RSVP encerrado): botões padrão, sem pular layout
  return (
    <div id="hero-cta" className="mt-6 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:items-center lg:justify-start">
      <a id="hero-cta-button" href="#rsvp" className="btn-primary">
        {primary}
        <span aria-hidden="true">→</span>
      </a>
      {infoLink}
    </div>
  );
}
