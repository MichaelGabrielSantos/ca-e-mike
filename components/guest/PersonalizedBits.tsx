'use client';

import { useGuest } from './GuestContext';

/** Etiqueta de envelope personalizado no topo do Hero */
export function HeroGuestTag() {
  const { invite } = useGuest();
  if (!invite) return null;
  return (
    <div className="anim-fade mb-4 inline-flex items-center gap-2 rounded-full border border-dashed border-brick/40 bg-[#fdead5]/85 px-4 py-1.5 text-sm text-wine shadow-xs">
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
  if (!invite) return <>{fallback}</>;
  return (
    <>
      <strong className="font-semibold text-ink">{invite.label}</strong>, queremos muito ter você com a gente nesse dia.
    </>
  );
}

/** Selo no cartão de O Grande Dia */
export function BigDayGuestNote() {
  const { invite } = useGuest();
  if (!invite) return null;
  return (
    <p className="font-hand relative mb-6 text-center text-2xl text-brick sm:text-[1.7rem]">
      Um lugar à mesa pensado com carinho para {invite.label} ♥
    </p>
  );
}

/** Saudação personalizada no topo do bilhete de Informações Importantes */
export function ImportantInfoGuestGreeting() {
  const { invite } = useGuest();
  if (!invite) return null;
  return <p className="font-hand mb-3 text-3xl text-brick">Oi, {invite.label},</p>;
}

