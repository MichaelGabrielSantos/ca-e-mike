'use client';

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  PRICING,
  formatBRL,
  maskWhatsapp,
  summarizeGroup,
  validateRsvp,
  type RsvpPayload,
  type ValidationErrors,
} from '@/lib/rsvp';
import { RSVP_TOKEN_KEY, safeLocal, useGuest } from '@/components/guest/GuestContext';

interface Copy {
  successYes: string;
  successNo: string;
  closedText: string;
}

type Phase = 'loading' | 'form' | 'submitting' | 'done';

export function RsvpForm({ copy }: { copy: Copy }) {
  const { ready, rsvpOpen, maxCompanions, invite, saveEditToken, setGuestRsvpName, applyInviteCode } = useGuest();

  const [phase, setPhase] = useState<Phase>('loading');
  const [isUpdate, setIsUpdate] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);

  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [attending, setAttending] = useState<boolean | null>(null);
  const [extraAdults, setExtraAdults] = useState(0);
  const [children, setChildren] = useState(0);
  const [names, setNames] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);

  const [showCodeBox, setShowCodeBox] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [codeMsg, setCodeMsg] = useState<string | null>(null);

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

  /* Pré-preenche o nome a partir do convite individual caso seja nome completo e o campo esteja vazio */
  useEffect(() => {
    if (invite && !fullName && !hasPrevious) {
      const clean = invite.label.trim();
      if (clean.includes(' ') && !/\b(fam[ií]lia|casal|\be\b|&)\b/i.test(clean)) {
        setFullName(clean);
      }
    }
  }, [invite, fullName, hasPrevious]);

  /* Carrega confirmação anterior (por token salvo ou pelo convite individual) */
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const token = safeLocal.get(RSVP_TOKEN_KEY);
    const code = invite?.code ?? '';

    (async () => {
      if (token || code) {
        try {
          const r = await fetch(`/api/rsvp/mine${code ? `?convite=${encodeURIComponent(code)}` : ''}`, {
            headers: token ? { 'x-edit-token': token } : undefined,
          });
          if (r.ok && !cancelled) {
            const { rsvp } = await r.json();
            setFullName(rsvp.fullName);
            setGuestRsvpName(rsvp.fullName);
            setWhatsapp(maskWhatsapp(rsvp.whatsapp));
            setAttending(rsvp.attending);
            setExtraAdults(rsvp.extraAdults);
            setChildren(rsvp.children);
            setNames(rsvp.companionNames);
            setMessage(rsvp.message ?? '');
            setConsent(true);
            setHasPrevious(true);
            setResult({ attending: rsvp.attending, ...summarizeGroup(rsvp.attending, rsvp.extraAdults, rsvp.children) });
            setPhase('done');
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
      if (!cancelled) setPhase('form');
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, invite?.code, setGuestRsvpName]);

  const max = maxCompanions;
  const companionsCount = extraAdults + children;
  const summary = useMemo(() => summarizeGroup(attending === true, extraAdults, children), [attending, extraAdults, children]);

  // Ajusta caso o limite mude ao aplicar um código de convite
  useEffect(() => {
    if (extraAdults + children > max) {
      const nextExtra = Math.min(extraAdults, max);
      const nextKids = Math.min(children, Math.max(0, max - nextExtra));
      setExtraAdults(nextExtra);
      setChildren(nextKids);
    }
  }, [max, extraAdults, children]);

  // Mantém a lista de nomes do tamanho certo
  useEffect(() => {
    setNames((prev) => {
      const next = prev.slice(0, companionsCount);
      while (next.length < companionsCount) next.push('');
      return next;
    });
  }, [companionsCount]);

  function buildPayload(): RsvpPayload {
    return {
      fullName,
      whatsapp,
      attending: attending === true,
      extraAdults: attending ? extraAdults : 0,
      children: attending ? children : 0,
      companionNames: attending ? names : [],
      message: message.trim() || undefined,
      inviteCode: invite?.code,
      editToken: safeLocal.get(RSVP_TOKEN_KEY) ?? undefined,
      consent,
    };
  }

  async function onApplyCode(e: FormEvent) {
    e.preventDefault();
    setCodeMsg(null);
    const res = await applyInviteCode(manualCode);
    if (!res.ok) {
      setCodeMsg(res.error ?? 'Código inválido.');
    } else {
      setShowCodeBox(false);
      setManualCode('');
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setServerError(null);
    if (attending === null) {
      setServerError('Conta pra gente se você vem ou não 🙂');
      return;
    }
    const payload = buildPayload();
    const v = validateRsvp(payload, max);
    setErrors(v);
    if (Object.keys(v).length) {
      focusFirstError();
      return;
    }

    setPhase('submitting');
    try {
      const res = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.fields ?? {});
        setServerError(data.error ?? 'Não deu certo. Tenta de novo?');
        setPhase('form');
        if (data.fields) focusFirstError();
        return;
      }
      saveEditToken(data.editToken);
      setGuestRsvpName(fullName.trim());
      setIsUpdate(Boolean(data.updated) || hasPrevious);
      setHasPrevious(true);
      setResult({ attending: data.attending, ...data.summary });
      setPhase('done');
      requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch {
      setServerError('Parece que a conexão caiu. Confere a internet e tenta de novo?');
      setPhase('form');
    }
  }

  function focusFirstError() {
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      el?.focus({ preventScroll: false });
    });
  }

  function editAgain() {
    setPhase('form');
    setServerError(null);
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  /* ------------------------------------------------------------------ */

  if (phase === 'loading' || !ready) {
    return (
      <div ref={topRef} className="flex min-h-[22rem] items-center justify-center" aria-busy="true" aria-live="polite">
        <span className="font-hand animate-pulse text-2xl text-brick/70">abrindo o seu convite...</span>
      </div>
    );
  }

  if (!rsvpOpen && phase !== 'done') {
    return (
      <div ref={topRef} className="py-10 text-center">
        <p className="font-serif text-2xl text-ink">{copy.closedText}</p>
      </div>
    );
  }

  if (phase === 'done' && result) {
    return (
      <div ref={topRef} className="scroll-mt-24 text-center" role="status" aria-live="polite">
        <div className="anim-pop mx-auto mb-4 grid h-20 w-20 place-items-center rounded-full bg-brick/10 text-brick">
          {result.attending ? (
            <svg viewBox="0 0 24 24" className="h-10 w-10" fill="currentColor" aria-hidden="true">
              <path d="M12.2 21c-4.6-3-9.9-7.3-9.6-12.3.2-3.3 3.2-5.4 6.1-4.5 1.6.5 2.8 1.8 3.5 3.5.8-1.9 2.2-3.5 4.3-3.9 3.1-.6 5.5 1.9 5 5.2-.5 4.5-5.3 8.3-8.8 11.5-.2.2-.3.4-.5.5Z" />
            </svg>
          ) : (
            <svg viewBox="0 0 32 32" className="h-10 w-10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4.5 8.8c7.7-.6 15.3-.6 23 0 .4 4.8.4 9.6 0 14.4-7.7.6-15.3.6-23 0-.4-4.8-.4-9.6 0-14.4Z" />
              <path d="M5 9.5c3.6 3.2 7.2 6 11 8.3 3.8-2.4 7.4-5.1 11-8.3" />
            </svg>
          )}
        </div>
        {isUpdate && <p className="mb-2 text-sm font-semibold tracking-wide text-ink/55 uppercase">resposta atualizada ✓</p>}
        {invite && (
          <p className="mb-1 text-sm font-medium text-wine/80">
            Convite de <strong>{invite.label}</strong>
          </p>
        )}
        <p className="font-hand mx-auto max-w-md text-[2.1rem] leading-[1.1] text-brick sm:text-[2.5rem]">
          {result.attending ? copy.successYes : copy.successNo}
        </p>

        {result.attending && (
          <div className="mx-auto mt-8 max-w-sm text-left">
            <GroupSummaryCard adults={result.adults} kids={result.children} total={result.estimatedTotal} />
          </div>
        )}

        <button type="button" onClick={editAgain} className="btn-ghost mt-8">
          Alterar minha resposta
        </button>
        <p className="mt-3 text-sm text-ink/55">
          Mudou alguma coisa? Pode atualizar quando quiser pelo link do seu convite ou deste mesmo aparelho.
        </p>
      </div>
    );
  }

  const submitting = phase === 'submitting';

  return (
    <div ref={topRef} className="scroll-mt-24">
      {invite ? (
        <div className="mb-6 rounded-2xl border border-dashed border-brick/35 bg-[#fdead5]/70 px-4 py-3.5 text-center">
          <p className="font-hand text-3xl text-brick">
            Oi, {invite.label}! <span aria-hidden="true">💌</span>
          </p>
          <p className="mt-0.5 text-xs text-ink/65">
            Seu convite personalizado está ativo
            {max > 0 ? ` (direito a até ${max} acompanhante${max > 1 ? 's' : ''})` : ' (convite individual)'}.
          </p>
        </div>
      ) : (
        <div className="mb-6 text-center">
          {!showCodeBox ? (
            <button
              type="button"
              onClick={() => setShowCodeBox(true)}
              className="text-xs font-semibold text-wine underline decoration-brick/40 decoration-wavy underline-offset-4 hover:text-brick"
            >
              Recebeu um link ou código de convite individual? Clique aqui
            </button>
          ) : (
            <form onSubmit={onApplyCode} className="rounded-2xl border border-dashed border-ink/20 bg-[#fdf8f1] p-3.5 text-left">
              <label htmlFor={`${uid}-code`} className="block text-xs font-semibold text-ink">
                Cole o código ou o link que enviamos pra você:
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id={`${uid}-code`}
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Ex.: k7m4p9x"
                  className="field py-2 text-sm"
                />
                <button type="submit" className="btn-primary min-h-10 shrink-0 px-4 text-sm">
                  Ativar
                </button>
              </div>
              {codeMsg && <p className="mt-1.5 text-xs font-medium text-brick">{codeMsg}</p>}
            </form>
          )}
        </div>
      )}

      {hasPrevious && (
        <p className="mb-6 rounded-xl bg-brick/8 px-4 py-3 text-center text-sm text-ink">
          Você já respondeu antes. Ajuste o que precisar e envie de novo, que a gente atualiza!
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-7">
        {/* Vem ou não vem */}
        <fieldset>
          <legend className="field-label mb-3 text-center sm:text-left">
            {invite ? `${invite.label}, podemos contar com você?` : 'Você vem?'}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceCard
              name={`${uid}-attending`}
              checked={attending === true}
              onChange={() => setAttending(true)}
              title="Sim, estarei presente!"
              hint="Pode contar comigo"
              emoji="🥂"
            />
            <ChoiceCard
              name={`${uid}-attending`}
              checked={attending === false}
              onChange={() => setAttending(false)}
              title="Infelizmente não poderei ir"
              hint="Mas vou torcer daqui"
              emoji="💌"
            />
          </div>
        </fieldset>

        {attending !== null && (
          <div className="anim-fade space-y-6">
            <Field id={`${uid}-name`} label="Seu nome completo" error={errors.fullName}>
              <input
                id={`${uid}-name`}
                className="field"
                autoComplete="name"
                autoCapitalize="words"
                enterKeyHint="next"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? `${uid}-name-err` : undefined}
                placeholder="Nome e sobrenome"
                maxLength={120}
              />
            </Field>

            <Field id={`${uid}-wpp`} label="WhatsApp" error={errors.whatsapp} hint="Só para falarmos com você sobre a festa.">
              <input
                id={`${uid}-wpp`}
                className="field"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                enterKeyHint="next"
                value={whatsapp}
                onChange={(e) => setWhatsapp(maskWhatsapp(e.target.value))}
                aria-invalid={Boolean(errors.whatsapp)}
                aria-describedby={errors.whatsapp ? `${uid}-wpp-err` : `${uid}-wpp-hint`}
                placeholder="(11) 91234-5678"
              />
            </Field>

            {attending && (
              <div className="space-y-6">
                {max > 0 ? (
                  <fieldset className="rounded-2xl border border-dashed border-ink/20 p-4 sm:p-5">
                    <legend className="px-1 text-sm font-semibold text-ink">Quem vem com você?</legend>
                    <p className="mb-4 text-sm text-ink/60">
                      Seu convite inclui até <strong className="text-ink">{max} acompanhante{max > 1 ? 's' : ''}</strong>.
                    </p>
                    <div className="space-y-3">
                      <Stepper
                        label="Acompanhantes adultos"
                        hint={formatBRL(PRICING.adult) + ' por pessoa'}
                        value={extraAdults}
                        onChange={setExtraAdults}
                        max={max - children}
                      />
                      <Stepper
                        label="Crianças"
                        hint={formatBRL(PRICING.child) + ' por criança'}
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
                      <div className="mt-5 space-y-3">
                        <p className="text-sm font-semibold text-ink">Nome dos acompanhantes</p>
                        {names.map((n, i) => {
                          const isKid = i >= extraAdults;
                          const label = isKid ? `Criança ${i - extraAdults + 1}` : `Adulto ${i + 1}`;
                          return (
                            <div key={i}>
                              <label htmlFor={`${uid}-c${i}`} className="sr-only">
                                {label}
                              </label>
                              <div className="relative">
                                <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-xs font-bold tracking-wide text-ink/45 uppercase">
                                  {isKid ? '🧒' : '🙂'}
                                </span>
                                <input
                                  id={`${uid}-c${i}`}
                                  className="field pl-11"
                                  autoCapitalize="words"
                                  value={n}
                                  placeholder={`${label}: nome completo`}
                                  maxLength={120}
                                  aria-invalid={Boolean(errors.companionNames) && n.trim().length < 2}
                                  onChange={(e) => setNames((prev) => prev.map((p, j) => (j === i ? e.target.value : p)))}
                                />
                              </div>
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
                ) : (
                  <p className="rounded-2xl border border-dashed border-ink/20 px-4 py-3 text-sm text-ink/70">
                    Esse convite é individual 💌 Se tiver alguma dúvida, fala com a gente!
                  </p>
                )}

                <GroupSummaryCard adults={summary.adults} kids={summary.children} total={summary.estimatedTotal} />
              </div>
            )}

            <Field
              id={`${uid}-msg`}
              label={attending ? 'Quer deixar um recadinho? (opcional)' : 'Quer deixar um recado pra gente? (opcional)'}
              error={errors.message}
            >
              <textarea
                id={`${uid}-msg`}
                className="field min-h-24 resize-y"
                value={message}
                maxLength={500}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={attending ? 'Restrição alimentar, música que não pode faltar, um oi...' : 'Manda um abraço 🙂'}
              />
            </Field>

            <div>
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-ink/75">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  aria-invalid={Boolean(errors.consent)}
                  className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-brick"
                />
                <span>
                  Tudo bem guardar esses dados <strong className="font-semibold text-ink">só para organizar a festa</strong>. Apenas os noivos têm acesso, e eles serão apagados depois do casamento.
                </span>
              </label>
              {errors.consent && (
                <p className="field-error" role="alert">
                  {errors.consent}
                </p>
              )}
            </div>

            {serverError && (
              <p className="rounded-xl bg-brick/10 px-4 py-3 text-sm font-medium text-wine" role="alert">
                {serverError}
              </p>
            )}

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? 'Enviando...' : hasPrevious ? 'Atualizar minha resposta' : attending ? 'Confirmar presença' : 'Enviar resposta'}
              {!submitting && <span aria-hidden="true">→</span>}
            </button>
          </div>
        )}

        {attending === null && serverError && (
          <p className="text-center text-sm font-medium text-brick" role="alert">
            {serverError}
          </p>
        )}
      </form>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function GroupSummaryCard({ adults, kids, total }: { adults: number; kids: number; total: number }) {
  return (
    <div className="rounded-2xl bg-paper/80 p-5" style={{ backgroundImage: 'inherit' }} aria-live="polite">
      <p className="font-hand text-2xl leading-none text-brick">resumo do seu grupo</p>
      <dl className="mt-3 space-y-1.5 text-[0.95rem]">
        <Row label={`${adults} adulto${adults !== 1 ? 's' : ''}`} value={`${adults} × ${formatBRL(PRICING.adult)}`} />
        {kids > 0 && <Row label={`${kids} criança${kids !== 1 ? 's' : ''}`} value={`${kids} × ${formatBRL(PRICING.child)}`} />}
        <div className="!mt-3 flex items-baseline justify-between border-t border-dashed border-ink/20 pt-3">
          <dt className="font-semibold text-ink">Total estimado do grupo</dt>
          <dd className="font-serif text-2xl text-ink">{formatBRL(total)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-ink/60">
        É só uma estimativa para ajudar na organização. Nada é cobrado por aqui: a comemoração é com comanda individual no restaurante.
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink/80">{label}</dt>
      <dd className="text-ink/70 tabular-nums">{value}</dd>
    </div>
  );
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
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
  hint,
  emoji,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  hint: string;
  emoji: string;
}) {
  return (
    <label
      className={`group relative flex cursor-pointer items-center gap-4 rounded-2xl border-[1.5px] px-4 py-4 transition-all duration-300 ${
        checked
          ? 'border-brick bg-brick/[0.06] shadow-[0_6px_18px_-10px_rgb(168_61_48/0.6)]'
          : 'border-ink/15 bg-[#fdf8f1] hover:border-ink/35'
      }`}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span className={`text-2xl transition-transform duration-300 ${checked ? 'scale-110 -rotate-6' : 'group-hover:-rotate-6'}`} aria-hidden="true">
        {emoji}
      </span>
      <span className="flex-1">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="block text-sm text-ink/55">{hint}</span>
      </span>
      <span
        aria-hidden="true"
        className={`grid h-6 w-6 place-items-center rounded-full border-2 transition-colors ${checked ? 'border-brick bg-brick text-cream' : 'border-ink/25'}`}
      >
        {checked && (
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.5 8.5l3 3 6-7" />
          </svg>
        )}
      </span>
      <span className="pointer-events-none absolute inset-0 rounded-2xl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brick peer-focus-visible:outline-dashed" />
    </label>
  );
}

function Stepper({ label, hint, value, onChange, max }: { label: string; hint: string; value: number; onChange: (n: number) => void; max: number }) {
  const canDec = value > 0;
  const canInc = value < max;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[#fdf8f1] px-4 py-3">
      <div>
        <p className="font-semibold text-ink">{label}</p>
        <p className="text-xs text-ink/55">{hint}</p>
      </div>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        <StepBtn label={`Remover ${label.toLowerCase()}`} disabled={!canDec} onClick={() => onChange(Math.max(0, value - 1))}>
          −
        </StepBtn>
        <output className="w-8 text-center font-serif text-2xl tabular-nums text-ink" aria-live="polite">
          {value}
        </output>
        <StepBtn label={`Adicionar ${label.toLowerCase()}`} disabled={!canInc} onClick={() => onChange(Math.min(max, value + 1))}>
          +
        </StepBtn>
      </div>
    </div>
  );
}

function StepBtn({ children, label, disabled, onClick }: { children: ReactNode; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-ink/20 text-xl leading-none text-ink transition-all hover:border-brick hover:text-brick active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-ink/20 disabled:hover:text-ink"
    >
      {children}
    </button>
  );
}
