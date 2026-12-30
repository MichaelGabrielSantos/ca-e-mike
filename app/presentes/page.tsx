import type { Metadata } from 'next';
import { wedding } from '@/content/wedding';
import { GuestProvider } from '@/components/guest/GuestContext';
import { Gifts } from '@/components/sections/Gifts';
import { RevealObserver } from '@/components/ui/RevealObserver';

/**
 * Lista de presentes em página própria. Não aparece no site principal
 * (sem link no menu nem na home) e não é indexada: o link é enviado só
 * para quem pede. Aceita ?convite=codigo para já identificar o convidado.
 */
export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: `Presentes · ${wedding.couple.signature}`,
  robots: { index: false, follow: false },
  openGraph: { title: `Presentes · ${wedding.couple.signature}` },
};

export default function PresentesPage() {
  return (
    <GuestProvider>
      <main className="min-h-dvh">
        <Gifts />
      </main>
      <footer className="px-5 pb-12 text-center">
        <p className="font-hand text-3xl text-brick">{wedding.couple.signature}</p>
        <a href="/" className="mt-2 inline-block text-xs text-ink/50 underline underline-offset-4 hover:text-brick">
          ver o convite e confirmar presença
        </a>
      </footer>
      <RevealObserver />
    </GuestProvider>
  );
}
