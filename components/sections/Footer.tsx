import { wedding } from '@/content/wedding';
import { Doodle } from '@/components/ui/Doodles';

export function Footer() {
  const { footer, couple } = wedding;
  return (
    <footer
      className="border-t border-dashed border-ink/10 px-5 pt-10 pb-16 text-center sm:px-8"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 4rem)' }}
    >
      <div className="mx-auto max-w-lg">
        <p className="font-serif text-2xl text-wine italic sm:text-3xl">
          {footer.closingHighlight}
        </p>
        <Doodle name="squiggle" className="mx-auto mt-3 h-3 w-28 text-brick/40" />
        <p className="font-hand mt-4 text-5xl text-brick">{couple.signature}</p>
        <p className="mt-1.5 text-sm text-ink/60">{footer.note}</p>
        <p className="mx-auto mt-7 max-w-md text-xs leading-relaxed text-ink/45">
          {footer.privacy}
        </p>
        <a
          href="#topo"
          className="mt-6 inline-block text-xs font-semibold tracking-wide text-ink/50 uppercase transition-colors hover:text-brick"
        >
          voltar ao início ↑
        </a>
      </div>
    </footer>
  );
}
