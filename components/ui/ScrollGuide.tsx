"use client";

import { useEffect, useState } from "react";

interface StepTarget {
  currentId: string;
  nextId: string;
  label: string;
}

const JOURNEY: StepTarget[] = [
  {
    currentId: "topo",
    nextId: "historia",
    label: "Desça para ler nossa história",
  },
  {
    currentId: "historia",
    nextId: "grande-dia",
    label: "Continue · O Grande Dia",
  },
  {
    currentId: "grande-dia",
    nextId: "traje",
    label: "Veja a paleta & dicas de traje",
  },
  {
    currentId: "traje",
    nextId: "informacoes",
    label: "Importante · Sobre o Jantar",
  },
  {
    currentId: "informacoes",
    nextId: "rsvp",
    label: "Agora sim · Confirme sua presença",
  },
  {
    currentId: "rsvp",
    nextId: "presentes",
    label: "Quase no fim · Lista de presentes",
  },
];

export function ScrollGuide() {
  const [progress, setProgress] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [atBottom, setAtBottom] = useState(false);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    let raf = 0;

    function update() {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, scrollTop / maxScroll));
      setProgress(pct);

      const giftsEl = document.getElementById("presentes");
      const giftsTop = giftsEl ? giftsEl.getBoundingClientRect().top : Infinity;
      // Esconde a pílula quando já chegou na última seção ou no fim da página
      setAtBottom(pct > 0.93 || giftsTop < window.innerHeight * 0.45);

      const probeY = window.innerHeight * 0.42;
      let activeIdx = 0;
      for (let i = 0; i < JOURNEY.length; i++) {
        const el = document.getElementById(JOURNEY[i].currentId);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= probeY) {
            activeIdx = i;
          }
        }
      }
      setStepIndex(activeIdx);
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

  const currentStep = JOURNEY[stepIndex] ?? JOURNEY[0];
  const hidePill = atBottom || typing;

  function goNext() {
    const nextEl = document.getElementById(currentStep.nextId);
    if (nextEl) {
      nextEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <>
      {/* Fio superior de progresso de leitura */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-1 bg-ink/8"
      >
        <div
          className="h-full bg-brick transition-[width] duration-150 ease-out"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      {/* Pílula flutuante animada convidando a pessoa a descer até o final */}
      <div
        className={`pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 transition-all duration-500 ${
          hidePill ? "translate-y-8 opacity-0" : "translate-y-0 opacity-100"
        }`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <button
          type="button"
          onClick={goNext}
          tabIndex={hidePill ? -1 : 0}
          className="anim-float-pill pointer-events-auto inline-flex items-center gap-2.5 rounded-full border border-brick/30 bg-[#fdf8f1]/95 px-5 py-2.5 text-xs font-semibold text-ink shadow-[0_10px_28px_-8px_rgb(52_37_31/0.45)] backdrop-blur-xs transition-colors hover:border-brick hover:text-brick sm:text-sm"
        >
          <span>{currentStep.label}</span>
          <span
            className="grid h-6 w-6 place-items-center rounded-full bg-brick text-cream"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 16 16"
              className="anim-nudge h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8 3v10M4 9l4 4 4-4" />
            </svg>
          </span>
        </button>
      </div>
    </>
  );
}
