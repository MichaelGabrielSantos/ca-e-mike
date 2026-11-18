import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';

export function Footer() {
  const { footer, couple } = wedding;
  return (
    <footer className="px-5 pt-6 pb-12 text-center sm:px-8" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 3rem)' }}>
      <div className="mx-auto max-w-lg">
        <Doodle name="squiggle" className="mx-auto h-3 w-28 text-brick/40" />
        <p className="font-hand mt-6 text-5xl text-brick">{couple.signature}</p>
        <p className="mt-2 text-sm text-ink/60">{footer.note}</p>
        <p className="mx-auto mt-8 max-w-md text-xs leading-relaxed text-ink/45">{footer.privacy}</p>
        <a href="#topo" className="mt-6 inline-block text-xs font-semibold tracking-wide text-ink/50 uppercase transition-colors hover:text-brick">
          voltar ao topo ↑
        </a>
      </div>
    </footer>
  );
}

