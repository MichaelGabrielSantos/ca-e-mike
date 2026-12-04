import { SiteNav } from '@/components/ui/SiteNav';
import { Hero } from '@/components/sections/Hero';
import { InviteSummary } from '@/components/sections/InviteSummary';
import { ImportantInfo } from '@/components/sections/ImportantInfo';
import { DinnerInfo } from '@/components/sections/DinnerInfo';
import { Rsvp } from '@/components/sections/Rsvp';
import { BigDay } from '@/components/sections/BigDay';
import { OurStory } from '@/components/sections/OurStory';
import { Footer } from '@/components/sections/Footer';
import { RevealObserver } from '@/components/ui/RevealObserver';
import { GuestProvider } from '@/components/guest/GuestContext';

/** Página estática (SSG): HTML pronto na CDN, JS só nas ilhas interativas. */
export const dynamic = 'force-static';

export default function Home() {
  return (
    <GuestProvider>
      <SiteNav />
      <Hero />
      <main>
        <InviteSummary />
        <ImportantInfo />
        <DinnerInfo />
        <Rsvp />
        <BigDay />
        <OurStory />
      </main>
      <Footer />
      <RevealObserver />
    </GuestProvider>
  );
}
