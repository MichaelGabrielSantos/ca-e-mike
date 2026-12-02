"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  PRICING,
  formatBRL,
  summarizeGroup,
  validateRsvp,
  type RsvpPayload,
  type ValidationErrors,
} from "@/lib/rsvp";
import {
  RSVP_TOKEN_KEY,
  safeLocal,
  useGuest,
} from "@/components/guest/GuestContext";

interface Copy {
  successYes: string;
  successNo: string;
  closedText: string;
}

type Phase = "loading" | "form" | "submitting" | "done";

export function RsvpForm({ copy }: { copy: Copy }) {
  const {
    ready,
    rsvpOpen,
    maxCompanions,
    invite,
    saveEditToken,
    setGuestRsvpName,
  } = useGuest();

  const [phase, setPhase] = useState<Phase>("loading");
  const [isUpdate, setIsUpdate] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);

  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [attending, setAttending] = useState<boolean | null>(null);
  const [extraAdults, setExtraAdults] = useState(0);
  const [children, setChildren] = useState(0);
  const [names, setNames] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [showNotesField, setShowNotesField] = useState(false);

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    attending: boolean;
    adults: number;
    children: number;
    total: number;
    estimatedTotal: number;
  } | null>(null);

  const topRef = useRef<HTMLDivElement>(null);
  const uid = useId();

  /* Pré-preenche o nome a partir do convite individual quando aplicável */
  useEffect(() => {
    if (invite && !fullName && !hasPrevious) {
      const clean = invite.label.trim();
      if (
        clean.includes(" ") &&
        !/\b(fam[ií]lia|casal|\be\b|&)\b/i.test(clean)
      ) {
        setFullName(clean);
      }
    }
  }, [invite, fullName, hasPrevious]);

  /* Carrega confirmação anterior (por token salvo ou pelo código do convite) */
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const token = safeLocal.get(RSVP_TOKEN_KEY);
    const code = invite?.code ?? "";

    (async () => {
      if (token || code) {
        try {
          const r = await fetch(
            `/api/rsvp/mine${code ? `?convite=${encodeURIComponent(code)}` : ""}`,
            {
              headers: token ? { "x-edit-token": token } : undefined,
            },
          );
          if (r.ok && !cancelled) {
            const { rsvp } = await r.json();
            setFullName(rsvp.fullName);
            setGuestRsvpName(rsvp.fullName);
            setWhatsapp(rsvp.whatsapp ?? "");
            setAttending(rsvp.attending);
            setExtraAdults(rsvp.extraAdults);
            setChildren(rsvp.children);
            setNames(rsvp.companionNames);
            setMessage(rsvp.message ?? "");
            if (rsvp.message) setShowNotesField(true);
            setHasPrevious(true);
            setResult({
              attending: rsvp.attending,
              ...summarizeGroup(
                rsvp.attending,
                rsvp.extraAdults,
                rsvp.children,
              ),
            });
            setPhase("done");
            setIsUpdate(true);
            return;
          }
          if (r.status === 404 && token && !code) {
            safeLocal.remove(RSVP_TOKEN_KEY);
          }
        } catch {
          /* ignora */
        }
      }
      if (!cancelled) setPhase("form");
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, invite?.code, setGuestRsvpName]);

  const max = maxCompanions;
  const companionsCount = extraAdults + children;
  const summary = useMemo(
    () => summarizeGroup(attending === true, extraAdults, children),
    [attending, extraAdults, children],
  );

  useEffect(() => {
    if (extraAdults + children > max) {
      const nextExtra = Math.min(extraAdults, max);
      const nextKids = Math.min(children, Math.max(0, max - nextExtra));
      setExtraAdults(nextExtra);
      setChildren(nextKids);
    }
  }, [max, extraAdults, children]);

  useEffect(() => {
    setNames((prev) => {
      const next = prev.slice(0, companionsCount);
      while (next.length < companionsCount) next.push("");
      return next;
    });
  }, [companionsCount]);

  function buildPayload(): RsvpPayload {
    return {
      fullName,
      whatsapp: whatsapp || undefined,
      attending: attending === true,
      extraAdults: attending ? extraAdults : 0,
      children: attending ? children : 0,
      companionNames: attending ? names : [],
      message: attending && message.trim() ? message.trim() : undefined,
      inviteCode: invite?.code,
      editToken: safeLocal.get(RSVP_TOKEN_KEY) ?? undefined,
      consent: true,
    };
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError(null);
    if (attending === null) {
      setServerError("Selecione uma das duas opções acima para confirmar.");
      return;
    }
    const payload = buildPayload();
    const v = validateRsvp(payload, max);
    setErrors(v);
    if (Object.keys(v).length) {
      focusFirstError();
      return;
    }

    setPhase("submitting");
    try {
      const res = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.fields ?? {});
        setServerError(
          data.error ??
            "Não foi possível registrar agora. Tente novamente em instantes.",
        );
        setPhase("form");
        if (data.fields) focusFirstError();
        return;
      }
      saveEditToken(data.editToken);
      setGuestRsvpName(fullName.trim());
      setIsUpdate(Boolean(data.updated) || hasPrevious);
      setHasPrevious(true);
      setResult({ attending: data.attending, ...data.summary });
      setPhase("done");
      requestAnimationFrame(() =>
        topRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
    } catch {
      setServerError(
        "Parece que a conexão oscilou. Confira a internet e tente novamente.",
      );
      setPhase("form");
    }
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      el?.focus({ preventScroll: false });
    });
  }

  function editAgain() {
    setPhase("form");
    setServerError(null);
    requestAnimationFrame(() =>
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  /* ------------------------------------------------------------------ */

  if (phase === "loading" || !ready) {
    return (
      <div
        ref={topRef}
        className="flex min-h-[16rem] items-center justify-center"
        aria-busy="true"
        aria-live="polite"
      >
        <span className="font-hand animate-pulse text-2xl text-brick/70">
          preparando a lista...
        </span>
      </div>
    );
  }

  if (!rsvpOpen && phase !== "done") {
    return (
      <div ref={topRef} className="py-8 text-center">
        <p className="font-serif text-2xl text-ink">{copy.closedText}</p>
      </div>
    );
  }

  if (phase === "done" && result) {
    return (
      <div
        ref={topRef}
        className="scroll-mt-24 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="anim-pop mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-brick/10 text-brick">
          {result.attending ? (
            <svg
              viewBox="0 0 24 24"
              className="h-8 w-8"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12.2 21c-4.6-3-9.9-7.3-9.6-12.3.2-3.3 3.2-5.4 6.1-4.5 1.6.5 2.8 1.8 3.5 3.5.8-1.9 2.2-3.5 4.3-3.9 3.1-.6 5.5 1.9 5 5.2-.5 4.5-5.3 8.3-8.8 11.5-.2.2-.3.4-.5.5Z" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 32 32"
              className="h-8 w-8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4.5 8.8c7.7-.6 15.3-.6 23 0 .4 4.8.4 9.6 0 14.4-7.7.6-15.3.6-23 0-.4-4.8-.4-9.6 0-14.4Z" />
              <path d="M5 9.5c3.6 3.2 7.2 6 11 8.3 3.8-2.4 7.4-5.1 11-8.3" />
            </svg>
          )}
        </div>
        {isUpdate && (
          <p className="mb-1.5 text-xs font-bold tracking-wider text-ink/50 uppercase">
            confirmação atualizada ✓
          </p>
        )}
        <p className="font-hand mx-auto max-w-md text-[2rem] leading-[1.12] text-brick sm:text-[2.35rem]">
          {result.attending ? copy.successYes : copy.successNo}
        </p>

        {result.attending && (
          <div className="mx-auto mt-6 max-w-sm text-left">
            <GroupSummaryCard adults={result.adults} kids={result.children} />
          </div>
        )}

        <button
          type="button"
          onClick={editAgain}
          className="btn-ghost mt-7 text-sm"
        >
          Precisa alterar sua resposta?
        </button>
      </div>
    );
  }

  const submitting = phase === "submitting";

  return (
    <div ref={topRef} className="scroll-mt-24">
      {invite && (
        <div className="mb-6 rounded-xl border border-dashed border-brick/35 bg-[#fdead5]/65 px-4 py-3 text-center">
          <p className="font-hand text-2xl text-brick sm:text-3xl">
            Convite de {invite.label} <span aria-hidden="true">💌</span>
          </p>
          <p className="text-xs text-ink/65">
            {max > 0
              ? `Você pode incluir até ${max} acompanhante${max > 1 ? "s" : ""} além de você.`
              : "Convite individual."}
          </p>
        </div>
      )}

      {hasPrevious && (
        <p className="mb-5 rounded-xl bg-brick/8 px-4 py-2.5 text-center text-sm text-ink">
          Altere o que precisar abaixo e clique em atualizar.
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <Field id={`${uid}-name`} label="Nome completo" error={errors.fullName}>
          <input
            id={`${uid}-name`}
            className="field"
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="next"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (errors.fullName)
                setErrors((prev) => ({ ...prev, fullName: undefined }));
            }}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? `${uid}-name-err` : undefined}
            placeholder="Digite seu nome e sobrenome"
            maxLength={120}
          />
        </Field>

        {/* Duas opções claras */}
        <fieldset>
          <legend className="field-label mb-2.5">
            Confirmação de presença
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceCard
              name={`${uid}-attending`}
              checked={attending === true}
              onChange={() => {
                setAttending(true);
                setServerError(null);
              }}
              title="Sim, estarei presente!"
              emoji="🥂"
            />
            <ChoiceCard
              name={`${uid}-attending`}
              checked={attending === false}
              onChange={() => {
                setAttending(false);
                setServerError(null);
              }}
              title="Infelizmente, não poderei ir."
              emoji="💌"
            />
          </div>
        </fieldset>

        {/* Campos adicionais apenas para quem vai comparecer */}
        {attending === true && (
          <div className="anim-fade space-y-5">
            {max > 0 && (
              <fieldset className="rounded-2xl border border-dashed border-ink/20 p-4 sm:p-5">
                <legend className="px-1 text-sm font-semibold text-ink">
                  Acompanhantes (se aplicável)
                </legend>
                <p className="mb-3.5 text-xs text-ink/65">
                  Você pode incluir até{" "}
                  <strong className="text-ink">
                    {max} pessoa{max > 1 ? "s" : ""}
                  </strong>{" "}
                  além de você.
                </p>
                <div className="space-y-2.5">
                  <Stepper
                    label="Adultos acompanhantes"
                    hint={`${formatBRL(PRICING.adult)} por pessoa no restaurante`}
                    value={extraAdults}
                    onChange={setExtraAdults}
                    max={max - children}
                  />
                  <Stepper
                    label="Crianças"
                    hint={`${formatBRL(PRICING.child)} por criança no restaurante`}
                    value={children}
                    onChange={setChildren}
                    max={max - extraAdults}
                  />
                </div>
                {errors.companions && (
                  <p className="field-error" role="alert">
                    {errors.companions}
                  </p>
                )}

                {companionsCount > 0 && (
                  <div className="mt-4 space-y-2.5">
                    <p className="text-sm font-semibold text-ink">
                      Nome dos acompanhantes
                    </p>
                    {names.map((n, i) => {
                      const isKid = i >= extraAdults;
                      const label = isKid
                        ? `Criança ${i - extraAdults + 1}`
                        : `Acompanhante ${i + 1}`;
                      return (
                        <div key={i}>
                          <label htmlFor={`${uid}-c${i}`} className="sr-only">
                            {label}
                          </label>
                          <input
                            id={`${uid}-c${i}`}
                            className="field py-3 text-sm"
                            autoCapitalize="words"
                            value={n}
                            placeholder={`${label}: nome completo`}
                            maxLength={120}
                            aria-invalid={
                              Boolean(errors.companionNames) &&
                              n.trim().length < 2
                            }
                            onChange={(e) =>
                              setNames((prev) =>
                                prev.map((p, j) =>
                                  j === i ? e.target.value : p,
                                ),
                              )
                            }
                          />
                        </div>
                      );
                    })}
                    {errors.companionNames && (
                      <p className="field-error" role="alert">
                        {errors.companionNames}
                      </p>
                    )}
                  </div>
                )}
              </fieldset>
            )}

            <GroupSummaryCard adults={summary.adults} kids={summary.children} />

            {/* Observações importantes recolhidas por padrão para manter o formulário leve */}
            {!showNotesField ? (
              <button
                type="button"
                onClick={() => setShowNotesField(true)}
                className="text-xs font-semibold text-ink/65 underline decoration-ink/30 underline-offset-4 hover:text-brick"
              >
                + Adicionar observação importante (ex.: restrição alimentar)
              </button>
            ) : (
              <Field
                id={`${uid}-msg`}
                label="Observações importantes (opcional)"
                error={errors.message}
              >
                <textarea
                  id={`${uid}-msg`}
                  className="field min-h-20 resize-y text-sm"
                  value={message}
                  maxLength={500}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Alguma restrição alimentar ou observação para a mesa?"
                />
              </Field>
            )}
          </div>
        )}

        {serverError && (
          <p
            className="rounded-xl bg-brick/10 px-4 py-3 text-sm font-medium text-wine"
            role="alert"
          >
            {serverError}
          </p>
        )}

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={submitting}
        >
          {submitting
            ? "Salvando na lista..."
            : hasPrevious
              ? "Atualizar confirmação"
              : attending === false
                ? "Enviar resposta"
                : "Confirmar presença na lista"}
          {!submitting && <span aria-hidden="true">→</span>}
        </button>

        <p className="text-center text-xs leading-relaxed text-ink/50">
          Seus dados ficam visíveis apenas para Michael &amp; Camila,
          exclusivamente para reservar os lugares da mesa.
        </p>
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function GroupSummaryCard({ adults, kids }: { adults: number; kids: number }) {
  const totalPeople = adults + kids;
  return (
    <div
      className="rounded-xl border border-dashed border-ink/15 bg-paper/65 px-4 py-3.5 text-sm"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold text-ink">
          Lugares reservados para o seu grupo:
        </span>
        <span className="font-serif text-xl text-brick">
          {totalPeople} lugar{totalPeople !== 1 ? "es" : ""} ({adults} adulto
          {adults !== 1 ? "s" : ""}
          {kids > 0 ? ` e ${kids} criança${kids !== 1 ? "s" : ""}` : ""})
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-ink/65">
        Lembrete: o Jantar no restaurante funciona com comanda individual (
        {formatBRL(PRICING.adult)} por adulto e {formatBRL(PRICING.child)} por
        criança, pagos diretamente ao estabelecimento no dia).
      </p>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink/55">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function ChoiceCard({
  name,
  checked,
  onChange,
  title,
  emoji,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  emoji: string;
}) {
  return (
    <label
      className={`group relative flex min-h-14 cursor-pointer items-center gap-3.5 rounded-2xl border-[1.5px] px-4 py-3.5 transition-all duration-200 ${
        checked
          ? "border-brick bg-brick/[0.06] shadow-[0_6px_18px_-10px_rgb(168_61_48/0.55)]"
          : "border-ink/15 bg-[#fdf8f1] hover:border-ink/35"
      }`}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span className="text-xl" aria-hidden="true">
        {emoji}
      </span>
      <span className="flex-1 text-sm font-semibold text-ink sm:text-[0.95rem]">
        {title}
      </span>
      <span
        aria-hidden="true"
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${
          checked ? "border-brick bg-brick text-cream" : "border-ink/25"
        }`}
      >
        {checked && (
          <svg
            viewBox="0 0 16 16"
            className="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3.5 8.5l3 3 6-7" />
          </svg>
        )}
      </span>
      <span className="pointer-events-none absolute inset-0 rounded-2xl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brick peer-focus-visible:outline-dashed" />
    </label>
  );
}

function Stepper({
  label,
  hint,
  value,
  onChange,
  max,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (n: number) => void;
  max: number;
}) {
  const canDec = value > 0;
  const canInc = value < max;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[#fdf8f1] px-3.5 py-2.5">
      <div>
        <p className="text-sm font-semibold text-ink">{label}</p>
        <p className="text-xs text-ink/55">{hint}</p>
      </div>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        <StepBtn
          label={`Remover ${label.toLowerCase()}`}
          disabled={!canDec}
          onClick={() => onChange(Math.max(0, value - 1))}
        >
          −
        </StepBtn>
        <output
          className="w-7 text-center font-serif text-2xl text-ink tabular-nums"
          aria-live="polite"
        >
          {value}
        </output>
        <StepBtn
          label={`Adicionar ${label.toLowerCase()}`}
          disabled={!canInc}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          +
        </StepBtn>
      </div>
    </div>
  );
}

function StepBtn({
  children,
  label,
  disabled,
  onClick,
}: {
  children: ReactNode;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-10 w-10 place-items-center rounded-full border-[1.5px] border-ink/20 text-lg leading-none text-ink transition-all hover:border-brick hover:text-brick active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-ink/20 disabled:hover:text-ink"
    >
      {children}
    </button>
  );
}
