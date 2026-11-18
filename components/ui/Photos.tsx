import Image from 'next/image';
import type { CSSProperties } from 'react';
import type { Photo } from '@/content/wedding';
import { Doodle } from './Doodles';

/** Gera um contorno de "papel recortado à mão" determinístico (mesmo resultado no servidor e no cliente). */
function tornPolygon(seed: number, steps = 14, amp = 2.2): string {
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const pts: string[] = [];
  const edge = (fx: (t: number) => [number, number]) => {
    for (let i = 0; i < steps; i++) {
      const [x, y] = fx(i / steps);
      pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
    }
  };
  const j = () => rnd() * amp;
  edge((t) => [t * 100, j()]);
  edge((t) => [100 - j(), t * 100]);
  edge((t) => [100 - t * 100, 100 - j()]);
  edge((t) => [j(), 100 - t * 100]);
  return `polygon(${pts.join(',')})`;
}

/* ------------------------------------------------------------------ */
/* Recorte (hero): PNG transparente com contorno branco                */
/* ------------------------------------------------------------------ */

export function CutoutPhoto({
  photo,
  variant,
  priority,
  sizes,
  className,
}: {
  photo: Photo;
  variant: 'a' | 'b';
  priority?: boolean;
  sizes: string;
  className?: string;
}) {
  if (photo.src) {
    return (
      <Image
        src={photo.src}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        sizes={sizes}
        priority={priority}
        className={`cutout h-auto w-full object-contain ${className ?? ''}`}
      />
    );
  }
  return <KidPlaceholder variant={variant} label={photo.alt} className={className} />;
}

/** Espaço reservado ilustrado: uma criança rabiscada sobre papel recortado. */
function KidPlaceholder({ variant, label, className }: { variant: 'a' | 'b'; label: string; className?: string }) {
  const clip = tornPolygon(variant === 'a' ? 3 : 11, 16, 2.6);
  return (
    <div className={`relative ${className ?? ''}`} role="img" aria-label={`Espaço para a foto: ${label}`}>
      <div className="cutout">
        <div
          className="relative aspect-[3/4] w-full bg-paper-deep"
          style={{
            clipPath: clip,
            backgroundImage:
              'radial-gradient(120% 80% at 50% 0%, rgb(255 255 255 / 0.45), transparent 60%), radial-gradient(rgb(52 37 31 / 0.06) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 9px 9px',
          }}
        >
          <svg viewBox="0 0 120 160" className="absolute inset-x-[8%] bottom-0 w-[84%] text-wine/80" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {/* cabeça */}
            <path d="M60 30c13 0 21 9 21 21s-9 22-21 22-21-10-21-22 8-21 21-21Z" fill="#f4e3cc" />
            {variant === 'a' ? (
              <>
                {/* franjinha + marias-chiquinhas */}
                <path d="M40 46c4-12 14-17 22-16 9 1 17 7 19 16-8-5-16-7-24-5-6 1-12 3-17 5Z" fill="currentColor" stroke="none" />
                <path d="M39 44c-8-2-14 4-13 12 1 6 6 9 10 6" />
                <path d="M81 44c8-2 14 4 13 12-1 6-6 9-10 6" />
                <path d="M32 47l-3-3m62 3 3-3" />
              </>
            ) : (
              <>
                {/* topete */}
                <path d="M41 45c2-11 11-16 20-16 10 0 18 6 20 15-7-3-13-4-20-3-7 0-13 2-20 4Z" fill="currentColor" stroke="none" />
                <path d="M58 30c-2-6 2-10 7-9-3 2-3 5-1 8" />
              </>
            )}
            {/* rosto */}
            <circle cx="52.5" cy="53" r="1.6" fill="currentColor" stroke="none" />
            <circle cx="67.5" cy="53" r="1.6" fill="currentColor" stroke="none" />
            <path d="M52 61c4 4 12 4 16 0" />
            <path d="M46 58h3m22 0h3" stroke="#a83d30" strokeOpacity=".5" />
            {/* corpo */}
            {variant === 'a' ? (
              <path d="M50 73c-8 3-15 14-19 31l-5 56h68l-5-56c-4-17-11-28-19-31-5 4-15 4-20 0Z" fill="#a83d30" fillOpacity=".18" />
            ) : (
              <path d="M49 73c-9 3-16 12-19 25l-4 62h68l-4-62c-3-13-10-22-19-25-6 4-16 4-22 0Z" fill="#702c2b" fillOpacity=".14" />
            )}
            <path d="M38 96c-6 10-10 20-11 30m66-30c6 10 10 20 11 30" />
            {variant === 'a' ? <path d="M54 90c2 2 4 2 6 0s4-2 6 0" stroke="#a83d30" /> : <path d="M48 96h24M48 104h24" strokeOpacity=".5" />}
          </svg>
          <span className="font-hand absolute inset-x-0 top-[5%] text-center text-[clamp(0.95rem,3.6vw,1.25rem)] leading-tight text-wine/70">
            foto {variant === 'a' ? 'da' : 'do'} {label.split(' ')[0]}
            <br />
            pequenininho{variant === 'a' ? 'a' : ''} aqui
          </span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Foto colada (polaroid) para a história                              */
/* ------------------------------------------------------------------ */

export function Snapshot({
  photo,
  sizes,
  rotate = 0,
  tape = 'center',
  className,
  seed = 1,
}: {
  photo: Photo;
  sizes: string;
  rotate?: number;
  tape?: 'center' | 'corners' | 'none';
  className?: string;
  seed?: number;
}) {
  const style = { '--r': `${rotate}deg`, transform: `rotate(${rotate}deg)` } as CSSProperties;
  return (
    <figure className={`snapshot ${className ?? ''}`} style={style}>
      {tape === 'center' && <span className="tape -top-3 left-1/2 -translate-x-1/2 -rotate-3" />}
      {tape === 'corners' && (
        <>
          <span className="tape -top-2 -left-6 w-20 -rotate-[38deg]" />
          <span className="tape -top-2 -right-6 w-20 rotate-[38deg]" />
        </>
      )}
      <div className="relative overflow-hidden bg-paper-deep" style={{ aspectRatio: `${photo.width} / ${photo.height}` }}>
        {photo.src ? (
          <Image src={photo.src} alt={photo.alt} fill sizes={sizes} className="object-cover" loading="lazy" />
        ) : (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-wine/55"
            role="img"
            aria-label={`Espaço para foto: ${photo.alt}`}
            style={{
              backgroundImage: `radial-gradient(rgb(52 37 31 / 0.07) 1px, transparent 1px), linear-gradient(${120 + seed * 25}deg, #e7d5bb, #dcc6a6)`,
              backgroundSize: '8px 8px, 100% 100%',
            }}
          >
            <Doodle name={seed % 2 ? 'heart' : 'sparkle'} className="h-8 w-8" />
            <span className="font-hand text-lg">sua foto aqui</span>
          </div>
        )}
      </div>
      {photo.caption && (
        <figcaption className="font-hand absolute inset-x-0 bottom-1.5 text-center text-xl text-ink/80">{photo.caption}</figcaption>
      )}
    </figure>
  );
}

/* ------------------------------------------------------------------ */
/* Parzinho lado a lado (parzin1 + parzin2 sempre juntas)              */
/* ------------------------------------------------------------------ */

export function PairedSnapshots({
  left,
  right,
  caption,
}: {
  left: Photo;
  right: Photo;
  caption?: string;
}) {
  return (
    <div className="relative mx-auto max-w-2xl">
      {/* Fita adesiva e coração unindo as duas fotos no centro */}
      <span className="tape top-4 left-1/2 z-30 -translate-x-1/2 rotate-2" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 z-30 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-cream shadow-md ring-2 ring-brick/30"
      >
        <Doodle name="heartFilled" className="h-5 w-5 text-brick" />
      </div>

      <div className="grid grid-cols-2 items-center gap-2 sm:gap-5">
        <Snapshot
          photo={left}
          rotate={-2.5}
          tape="center"
          sizes="(min-width: 768px) 320px, 46vw"
          className="z-10"
        />
        <Snapshot
          photo={right}
          rotate={2.5}
          tape="center"
          sizes="(min-width: 768px) 320px, 46vw"
          className="z-20"
        />
      </div>

      {caption && (
        <p className="font-hand mt-4 text-center text-2xl text-brick sm:text-3xl">{caption}</p>
      )}
    </div>
  );
}

