import { Hero } from '@/components/sections/Hero';
import { OurStory } from '@/components/sections/OurStory';
import { BigDay } from '@/components/sections/BigDay';
import { ImportantInfo } from '@/components/sections/ImportantInfo';
import { Rsvp } from '@/components/sections/Rsvp';
import { Gifts } from '@/components/sections/Gifts';
import { Footer } from '@/components/sections/Footer';
import { RevealObserver } from '@/components/ui/RevealObserver';
import { ScrollGuide } from '@/components/ui/ScrollGuide';
import { GuestProvider } from '@/components/guest/GuestContext';

/** Página estática (SSG): HTML pronto na CDN, JS só nas ilhas interativas. */
export const dynamic = 'force-static';

export default function Home() {
  return (
    <GuestProvider>
      <ScrollGuide />
      <Hero />
      <main>
        <OurStory />
        <BigDay />
        <ImportantInfo />
        <Rsvp />
        <Gifts />
      </main>
      <Footer />
      <RevealObserver />
    </GuestProvider>
  );
}
