'use client';

import { useEffect, useState } from 'react';
import { wedding } from '@/content/wedding';
import { useGuest } from '@/components/guest/GuestContext';

const NAV_ITEMS = [
  { id: 'topo', label: 'Início' },
  { id: 'essencial', label: 'O essencial' },
  { id: 'celebrar', label: 'Como celebraremos' },
  { id: 'jantar', label: 'Sobre o jantar' },
  { id: 'rsvp', label: 'Confirmar presença' },
  { id: 'grande-dia', label: 'O grande dia' },
  { id: 'historia', label: 'Nossa história' },
] as const;

export function SiteNav() {
  const { rsvpStatus, rsvpOpen } = useGuest();
  const responded = rsvpStatus === 'yes' || rsvpStatus === 'no';
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState<string>('topo');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showFloatingRsvp, setShowFloatingRsvp] = useState(false);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    let raf = 0;

    function update() {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, scrollTop / maxScroll)));

      const probeY = window.innerHeight * 0.35;
      let current = 'topo';
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= probeY) {
          current = item.id;
        }
      }
      setActiveId(current);

      const rsvpEl = document.getElementById('rsvp');
      const rsvpRect = rsvpEl?.getBoundingClientRect();
      const rsvpVisible = rsvpRect
        ? rsvpRect.top < window.innerHeight * 0.8 && rsvpRect.bottom > 80
        : false;
      // Barra aparece quando o botão de confirmar do topo já saiu da tela (ou nem coube nela)
      const heroBtn = document.getElementById('hero-cta-button')?.getBoundingClientRect();
      const heroCtaVisible = heroBtn ? heroBtn.bottom < window.innerHeight - 8 && heroBtn.top > 56 : scrollTop < 420;
      setShowFloatingRsvp(!heroCtaVisible && !rsvpVisible && current !== 'rsvp');
    }

    function onScroll() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    }

    function onFocusIn(e: FocusEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') setTyping(true);
    }

    function onFocusOut() {
      setTyping(false);
    }

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // O status chega depois da 1ª pintura: recalcula a barra sem esperar rolagem
  useEffect(() => {
    const t = setTimeout(() => window.dispatchEvent(new Event('scroll')), 50);
    return () => clearTimeout(t);
  }, [rsvpStatus]);

  return (
    <>
      <nav
        aria-label="Navegação do convite"
        className="sticky top-0 z-40 border-b border-dashed border-ink/12 bg-cream/92 backdrop-blur-xs"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="mx-auto flex h-13 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <a
            href="#topo"
            onClick={() => setMenuOpen(false)}
            className="font-hand text-2xl text-brick transition-opacity hover:opacity-85 sm:text-[1.7rem]"
          >
            {wedding.couple.signature}
          </a>

          {/* Links rápidos no desktop */}
          <ul className="hidden items-center gap-3.5 lg:flex xl:gap-5">
            {NAV_ITEMS.filter((i) => i.id !== 'rsvp').map((item) => {
              const isActive = activeId === item.id;
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className={`text-sm transition-colors ${
                      isActive
                        ? 'font-semibold text-brick underline decoration-brick/60 decoration-wavy underline-offset-4'
                        : 'font-medium text-ink/70 hover:text-brick'
                    }`}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            <a
              href="#rsvp"
              onClick={() => setMenuOpen(false)}
              className={`inline-flex min-h-9 items-center rounded-full px-3.5 py-1.5 text-xs font-semibold shadow-2xs transition-colors sm:px-4 sm:text-sm ${
                responded
                  ? 'border border-emerald-800/25 bg-emerald-50 text-emerald-900 hover:border-emerald-800/50'
                  : 'bg-brick text-cream hover:bg-wine'
              }`}
            >
              {rsvpStatus === 'yes' ? '✓ Confirmado' : rsvpStatus === 'no' ? 'Minha resposta' : 'Confirmar presença'}
            </a>

            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-ink/20 bg-[#fdf8f1] px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-brick hover:text-brick lg:hidden"
            >
              <span>{menuOpen ? 'Fechar' : 'Menu'}</span>
              <svg
                viewBox="0 0 16 16"
                className={`h-3.5 w-3.5 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 6l4 4 4-4" />
              </svg>
            </button>
          </div>
        </div>

        {menuOpen && (
          <div
            id="mobile-nav-drawer"
            className="border-t border-dashed border-ink/12 bg-[#fbf5ec] px-5 py-3 shadow-md lg:hidden"
          >
            <ul className="grid grid-cols-2 gap-1.5 text-sm">
              {NAV_ITEMS.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={() => setMenuOpen(false)}
                      className={`block rounded-lg px-3 py-2.5 transition-colors ${
                        isActive
                          ? 'bg-brick/10 font-semibold text-brick'
                          : 'font-medium text-ink/80 hover:bg-paper/60'
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div aria-hidden="true" className="h-[2px] w-full bg-transparent">
          <div
            className="h-full bg-brick/75 transition-[width] duration-150 ease-out"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </nav>

      {/* Barra fixa no celular para quem ainda não confirmou */}
      {(() => {
        const visible = showFloatingRsvp && !typing && !menuOpen && rsvpOpen && !responded && rsvpStatus !== 'unknown';
        return (
          <div
            className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 transition-all duration-300 sm:hidden ${
              visible ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
            }`}
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          >
            <a
              href="#rsvp"
              tabIndex={visible ? 0 : -1}
              aria-hidden={!visible}
              className="pointer-events-auto flex min-h-13 items-center justify-between gap-3 rounded-2xl border border-cream/25 bg-brick py-2 pr-2 pl-4 text-cream shadow-[0_10px_28px_-8px_rgb(52_37_31/0.6)] active:scale-[0.98]"
            >
              <span className="text-[0.8rem] leading-tight">
                <span className="block font-semibold">Você ainda não confirmou</span>
                <span className="block opacity-80">leva menos de 1 minuto</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-cream px-3.5 py-2 text-xs font-bold text-brick">
                Confirmar <span aria-hidden="true">→</span>
              </span>
            </a>
          </div>
        );
      })()}
    </>
  );
}
