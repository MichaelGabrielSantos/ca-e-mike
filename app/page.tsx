import { SiteNav } from '@/components/ui/SiteNav';
import { Hero } from '@/components/sections/Hero';
import { InviteSummary } from '@/components/sections/InviteSummary';
import { OurStory } from '@/components/sections/OurStory';
import { OurTableMeaning } from '@/components/sections/OurTableMeaning';
import { BigDay } from '@/components/sections/BigDay';
import { DressCode } from '@/components/sections/DressCode';
import { ImportantInfo } from '@/components/sections/ImportantInfo';
import { Rsvp } from '@/components/sections/Rsvp';
import { Gifts } from '@/components/sections/Gifts';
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
        <OurStory />
        <OurTableMeaning />
        <BigDay />
        <DressCode />
        <ImportantInfo />
        <Rsvp />
        <Gifts />
      </main>
      <Footer />
      <RevealObserver />
    </GuestProvider>
  );
}
