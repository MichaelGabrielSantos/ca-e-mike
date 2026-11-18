import type { CSSProperties, SVGProps } from 'react';

/**
 * Rabiscos desenhados à mão (SVG inline, sem requisições).
 * Com `draw`, o traço se desenha quando entra na tela.
 */

type DoodleName =
  | 'heart'
  | 'heartFilled'
  | 'squiggle'
  | 'underline'
  | 'arrow'
  | 'arrowLeft'
  | 'sparkle'
  | 'loop'
  | 'circle'
  | 'calendar'
  | 'clock'
  | 'pin'
  | 'gift'
  | 'envelope'
  | 'plus';

const PATHS: Record<DoodleName, { viewBox: string; d: string[]; fill?: boolean }> = {
  heart: {
    viewBox: '0 0 24 24',
    d: ['M12.4 20.6C8 17.7 2.7 13.5 3 8.7c.2-3.2 3.1-5.2 5.9-4.3 1.6.5 2.8 1.9 3.5 3.6.7-1.9 2.1-3.6 4.1-4 3-.6 5.3 1.8 4.9 5-.5 4.4-5.2 8.1-8.6 11.2-.3.3-.7.5-1.2.8'],
  },
  heartFilled: {
    viewBox: '0 0 24 24',
    fill: true,
    d: ['M12.2 21c-4.6-3-9.9-7.3-9.6-12.3.2-3.3 3.2-5.4 6.1-4.5 1.6.5 2.8 1.8 3.5 3.5.8-1.9 2.2-3.5 4.3-3.9 3.1-.6 5.5 1.9 5 5.2-.5 4.5-5.3 8.3-8.8 11.5-.2.2-.3.4-.5.5Z'],
  },
  squiggle: {
    viewBox: '0 0 130 16',
    d: ['M3 10c9-6 15-6 21 0s12 6 21 0 15-6 21 0 12 6 21 0 15-6 21 0 9 4 19 0'],
  },
  underline: {
    viewBox: '0 0 220 18',
    d: ['M4 12c40-6 92-9 150-7 22 1 42 3 62 6', 'M30 15c46-4 96-5 150-2'],
  },
  arrow: {
    viewBox: '0 0 48 48',
    d: ['M6 6c16 1 28 10 31 28', 'M29 29l8 7 3-10'],
  },
  arrowLeft: {
    viewBox: '0 0 48 48',
    d: ['M42 6c-16 1-28 10-31 28', 'M19 29l-8 7-3-10'],
  },
  sparkle: {
    viewBox: '0 0 24 24',
    d: ['M12 2.5v6', 'M12 15.5v6', 'M2.5 12h6', 'M15.5 12h6', 'M5.5 5.5l3 3', 'M15.5 15.5l3 3'],
  },
  loop: {
    viewBox: '0 0 80 30',
    d: ['M3 22c10-2 14-16 8-16S6 22 18 22s16-16 10-16-6 16 7 16 16-16 10-16-6 16 8 16 13-8 24-10'],
  },
  circle: {
    viewBox: '0 0 200 80',
    d: ['M110 6C60 2 10 14 8 38c-2 26 56 38 108 34 46-4 78-18 76-36-2-20-48-30-100-28-20 1-34 3-50 8'],
  },
  calendar: {
    viewBox: '0 0 32 32',
    d: ['M6.5 8.5c6-.7 13-.8 19.5-.2.6 6 .6 12.6-.2 18.6-6.4.6-12.8.5-19-.1-.7-6.1-.8-12.2-.3-18.3Z', 'M6.7 13.6c6.3-.4 12.6-.4 19 0', 'M11 5v6', 'M21 5v6', 'M11.5 19.5l2.2 2.2 4.6-5'],
  },
  clock: {
    viewBox: '0 0 32 32',
    d: ['M16.3 4.5c6.6 0 11.3 5 11.2 11.6-.1 6.6-5.3 11.5-11.7 11.4C9.4 27.4 4.6 22.4 4.6 16 4.7 9.4 9.7 4.6 16.6 4.6', 'M16 9.5v7l4.5 3'],
  },
  pin: {
    viewBox: '0 0 32 32',
    d: ['M16 28.5c-4.8-5.3-9.4-10.6-9.3-15.8C6.8 7.4 11 3.6 16.1 3.7c5.2.1 9.2 4 9.1 9.2-.1 5.1-4.5 10.3-9.2 15.6', 'M16.2 9.4c2 0 3.6 1.5 3.5 3.5 0 2-1.6 3.4-3.6 3.4-2 0-3.4-1.6-3.4-3.5.1-2 1.6-3.4 3.7-3.4'],
  },
  gift: {
    viewBox: '0 0 32 32',
    d: ['M5.5 12c7-.5 14-.5 21 0l-.2 4.5c-7 .4-13.8.4-20.6 0L5.5 12Z', 'M7 16.6c-.2 3.8 0 7.4.4 10.9 5.8.4 11.4.4 17.2 0 .4-3.6.5-7.2.3-10.9', 'M16 12v15.5', 'M16 12c-2.4-4.2-7.6-6.4-8.3-3.4-.6 2.6 4.6 3.4 8.3 3.4 3.8 0 9-.8 8.4-3.4-.8-3-6 -.8-8.4 3.4'],
  },
  envelope: {
    viewBox: '0 0 32 32',
    d: ['M4.5 8.8c7.7-.6 15.3-.6 23 0 .4 4.8.4 9.6 0 14.4-7.7.6-15.3.6-23 0-.4-4.8-.4-9.6 0-14.4Z', 'M5 9.5c3.6 3.2 7.2 6 11 8.3 3.8-2.4 7.4-5.1 11-8.3'],
  },
  plus: {
    viewBox: '0 0 24 24',
    d: ['M12.3 4.5c-.3 5-.4 10-.1 15', 'M4.6 12.2c5-.4 10-.4 15 .1'],
  },
};

export interface DoodleProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: DoodleName;
  /** Anima o traço ao entrar na tela */
  draw?: boolean;
  /** Atraso da animação do traço, em segundos */
  delay?: number;
  strokeWidth?: number;
  title?: string;
}

export function Doodle({ name, draw, delay, strokeWidth = 1.8, className, style, title, ...rest }: DoodleProps) {
  const def = PATHS[name];
  const css = { ...(style ?? {}), ...(delay !== undefined ? { '--draw-delay': `${delay}s` } : {}) } as CSSProperties;
  return (
    <svg
      viewBox={def.viewBox}
      fill="none"
      stroke={def.fill ? 'none' : 'currentColor'}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${draw && !def.fill ? 'draw ' : ''}${className ?? ''}`}
      style={css}
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {def.d.map((d, i) => (
        <path key={i} d={d} pathLength={draw ? 1 : undefined} fill={def.fill ? 'currentColor' : undefined} />
      ))}
    </svg>
  );
}

/** Divisor de papel rasgado entre seções */
export function TornEdge({ className, flip }: { className?: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 1440 40"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`block h-5 w-full sm:h-8 ${flip ? 'rotate-180' : ''} ${className ?? ''}`}
    >
      <path
        fill="currentColor"
        d="M0 40V18l38 6 41-9 33 8 46-11 29 9 52-7 31 10 44-12 36 8 40-6 47 10 28-9 51 6 33-11 42 9 38-4 46 8 30-10 49 7 36-6 44 9 27-8 50 10 34-9 41 5 45-7 32 10 47-8 39 6 36-9 44 8 31-6 48 9 29-10 43 7 40-5 37 8V40Z"
      />
    </svg>
  );
}

