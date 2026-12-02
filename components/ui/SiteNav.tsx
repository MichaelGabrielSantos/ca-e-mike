"use client";

import { useEffect, useState } from "react";
import { wedding } from "@/content/wedding";

const NAV_ITEMS = [
  { id: "topo", label: "Início" },
  { id: "historia", label: "Nossa história" },
  { id: "grande-dia", label: "O grande dia" },
  { id: "almoco", label: "Nosso Jantar" },
  { id: "rsvp", label: "Confirmar presença" },
  { id: "presentes", label: "Presentes" },
] as const;

export function SiteNav() {
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState<string>("topo");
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
      let current = "topo";
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= probeY) {
          current = item.id;
        }
      }
      setActiveId(current);

      // Mostra o botão persistente no celular após sair do topo e esconde quando já chegou no RSVP/Presentes
      const rsvpEl = document.getElementById("rsvp");
      const rsvpRect = rsvpEl?.getBoundingClientRect();
      const inOrPastRsvp = rsvpRect
        ? rsvpRect.top < window.innerHeight * 0.75 && rsvpRect.bottom > 80
        : false;
      setShowFloatingRsvp(
        scrollTop > 380 && !inOrPastRsvp && current !== "rsvp",
      );
    }

    function onScroll() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    }

    function onFocusIn(e: FocusEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT")
        setTyping(true);
    }

    function onFocusOut() {
      setTyping(false);
    }

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return (
    <>
      {/* Barra superior discreta e artesanal */}
      <nav
        aria-label="Navegação do convite"
        className="sticky top-0 z-40 border-b border-dashed border-ink/12 bg-cream/92 backdrop-blur-xs"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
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
          <ul className="hidden items-center gap-5 lg:flex">
            {NAV_ITEMS.filter((i) => i.id !== "rsvp").map((item) => {
              const isActive = activeId === item.id;
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className={`text-sm transition-colors ${
                      isActive
                        ? "font-semibold text-brick underline decoration-brick/60 decoration-wavy underline-offset-4"
                        : "font-medium text-ink/70 hover:text-brick"
                    }`}
                  >
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            {/* CTA compacto sempre visível no topo */}
            <a
              href="#rsvp"
              onClick={() => setMenuOpen(false)}
              className="inline-flex min-h-9 items-center rounded-full bg-brick px-3.5 py-1.5 text-xs font-semibold text-cream shadow-xs transition-colors hover:bg-wine sm:px-4 sm:text-sm"
            >
              Confirmar presença
            </a>

            {/* Botão de índice compacto no celular/tablet */}
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-ink/20 bg-[#fdf8f1] px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-brick hover:text-brick lg:hidden"
            >
              <span>{menuOpen ? "Fechar" : "Seções"}</span>
              <svg
                viewBox="0 0 16 16"
                className={`h-3.5 w-3.5 transition-transform ${menuOpen ? "rotate-180" : ""}`}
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

        {/* Menu suspenso leve estilo marcador de papel no mobile */}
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
                          ? "bg-brick/10 font-semibold text-brick"
                          : "font-medium text-ink/80 hover:bg-paper/60"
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

        {/* Indicador sutil de progresso de leitura */}
        <div aria-hidden="true" className="h-[2px] w-full bg-transparent">
          <div
            className="h-full bg-brick/75 transition-[width] duration-150 ease-out"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      </nav>

      {/* Botão persistente discreto no canto inferior do celular (acesso com o polegar sem cobrir leitura) */}
      <div
        className={`pointer-events-none fixed right-4 bottom-4 z-30 transition-all duration-300 sm:hidden ${
          showFloatingRsvp && !typing && !menuOpen
            ? "translate-y-0 opacity-100"
            : "translate-y-6 opacity-0"
        }`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <a
          href="#rsvp"
          tabIndex={showFloatingRsvp && !typing && !menuOpen ? 0 : -1}
          className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-cream/30 bg-brick px-4 py-2.5 text-xs font-semibold text-cream shadow-[0_8px_22px_-6px_rgb(52_37_31/0.55)] active:scale-95"
        >
          <span>Confirmar presença</span>
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </>
  );
}
