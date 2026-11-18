import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { wedding } from '@/content/wedding';

export const alt = `${wedding.couple.signature}: Save the Date`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const dynamic = 'force-static';

async function loadFont(family: string, text: string): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url)).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
    if (!src) return null;
    const res = await fetch(src[1]);
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function loadPosterDataUrl(): Promise<string | null> {
  try {
    const buf = await readFile(join(process.cwd(), 'public', 'photos', 'save-the-date.jpg'));
    return `data:image/jpeg;base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

const HEART =
  'M12.2 21c-4.6-3-9.9-7.3-9.6-12.3.2-3.3 3.2-5.4 6.1-4.5 1.6.5 2.8 1.8 3.5 3.5.8-1.9 2.2-3.5 4.3-3.9 3.1-.6 5.5 1.9 5 5.2-.5 4.5-5.3 8.3-8.8 11.5-.2.2-.3.4-.5.5Z';

export default async function OgImage() {
  const { hero, couple, date } = wedding;
  const handText = `${hero.eyebrow}${couple.signature}${date.pendingText}${date.label}`;
  const serifText = `${hero.headline}${hero.subheadline}`;
  const [hand, serif, poster] = await Promise.all([
    loadFont('Caveat:wght@700', handText),
    loadFont('Instrument+Serif', serifText),
    loadPosterDataUrl(),
  ]);

  const fonts: { name: string; data: ArrayBuffer; style: 'normal'; weight: 400 | 700 }[] = [];
  if (hand) fonts.push({ name: 'Caveat', data: hand, style: 'normal', weight: 700 });
  if (serif) fonts.push({ name: 'Instrument Serif', data: serif, style: 'normal', weight: 400 });

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: '#F7EBDD',
          padding: '56px 76px',
          position: 'relative',
          color: '#34251F',
        }}
      >
        {/* Moldura artesanal */}
        <div
          style={{
            position: 'absolute',
            inset: 22,
            border: '3px solid rgba(168,61,48,0.45)',
            borderRadius: '10px',
            display: 'flex',
          }}
        />

        {/* Coluna de texto */}
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 590 }}>
          <div
            style={{
              fontFamily: 'Caveat',
              fontSize: 108,
              color: '#A83D30',
              lineHeight: 0.9,
              transform: 'rotate(-2deg)',
              display: 'flex',
            }}
          >
            {hero.eyebrow}
          </div>
          <div style={{ fontFamily: 'Instrument Serif', fontSize: 78, marginTop: 18, lineHeight: 1.02, display: 'flex' }}>
            {hero.headline}
          </div>
          <div style={{ fontSize: 28, color: '#5A463C', marginTop: 18, lineHeight: 1.35, display: 'flex' }}>
            {hero.subheadline}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              marginTop: 32,
              fontFamily: 'Caveat',
              fontSize: 48,
              color: '#702C2B',
            }}
          >
            <span>{couple.signature}</span>
            <svg width="26" height="26" viewBox="0 0 24 24">
              <path d={HEART} fill="#A83D30" />
            </svg>
            <span>{date.isDefined ? date.label : date.pendingText}</span>
          </div>
        </div>

        {/* Cartão com a colagem de infância */}
        {poster && (
          <div
            style={{
              display: 'flex',
              background: '#FDEAD5',
              padding: 12,
              borderRadius: 10,
              boxShadow: '0 18px 38px rgba(52,37,31,0.28)',
              transform: 'rotate(2.2deg)',
            }}
          >
            <img src={poster} width={410} height={493} style={{ borderRadius: 6, objectFit: 'cover' }} />
          </div>
        )}
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
