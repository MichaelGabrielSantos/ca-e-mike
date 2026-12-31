'use client';

import { useActionState, useState, useTransition } from 'react';
import { removeMercadoPagoAction, saveMercadoPagoAction, type ActionState } from './actions';

export interface MpStatus {
  /** painel = colado aqui · vercel = variável de ambiente · null = desligado */
  source: 'painel' | 'vercel' | null;
  account: string;
  unreadable: boolean;
}

export function MercadoPagoSettings({ status }: { status: MpStatus }) {
  const [state, action, pending] = useActionState(saveMercadoPagoAction, undefined);
  const [removeState, setRemoveState] = useState<ActionState>(undefined);
  const [removing, startRemove] = useTransition();
  const [showForm, setShowForm] = useState(status.source === null);
  const on = status.source !== null;

  return (
    <div id="cartao" className="scroll-mt-16 rounded-2xl bg-[#fdf8f1] p-5 shadow-2xs ring-1 ring-ink/8 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-serif text-xl text-ink">💳 Cartão de crédito (Mercado Pago)</h3>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${on ? 'bg-emerald-100 text-emerald-900' : 'bg-ink/8 text-ink/60'}`}
        >
          {on ? 'Ligado' : 'Desligado'}
        </span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-ink/60">
        Opcional. Ligado, o convidado pode pagar uma cota ou um valor livre no cartão. O Pix continua sendo a opção
        principal (sem taxa). A taxa do cartão é descontada de vocês pelo Mercado Pago.
      </p>

      {status.unreadable && (
        <p className="mt-3 rounded-lg bg-brick/10 px-3 py-2 text-xs text-wine">
          Existe um token salvo, mas ele não pôde ser lido (a SESSION_SECRET da Vercel mudou). Cole o token de novo.
        </p>
      )}

      {on && (
        <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900 ring-1 ring-emerald-800/15">
          {status.source === 'painel' ? (
            <>
              Recebendo na conta <strong>{status.account || 'Mercado Pago'}</strong>.
            </>
          ) : (
            <>Ligado pela variável MP_ACCESS_TOKEN da Vercel. Se colar um token aqui, ele passa a valer no lugar.</>
          )}
          <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
            <button type="button" onClick={() => setShowForm((v) => !v)} className="underline underline-offset-4">
              {showForm ? 'Fechar' : 'Trocar token'}
            </button>
            {status.source === 'painel' && (
              <button
                type="button"
                disabled={removing}
                onClick={() => {
                  if (!window.confirm('Desligar o cartão e apagar o token do site?')) return;
                  startRemove(async () => setRemoveState(await removeMercadoPagoAction()));
                }}
                className="text-wine underline underline-offset-4"
              >
                {removing ? 'Desligando…' : 'Desligar cartão'}
              </button>
            )}
          </div>
        </div>
      )}
      {removeState?.ok && <p className="mt-2 text-sm font-medium text-emerald-800">{removeState.ok}</p>}

      {showForm && (
        <>
          <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-ink/80">
            <li>
              Entre em{' '}
              <a
                href="https://www.mercadopago.com.br/developers/panel/app"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brick underline underline-offset-4"
              >
                mercadopago.com.br/developers ↗
              </a>{' '}
              com a conta que vai receber o dinheiro.
            </li>
            <li>
              Em <strong>Suas integrações</strong>, toque em <strong>Criar aplicação</strong> (qualquer nome, ex.:
              &quot;Casamento&quot;). Se perguntar o produto, escolha <strong>Checkout Pro</strong> / pagamentos online.
            </li>
            <li>
              Abra a aplicação e vá em <strong>Credenciais de produção</strong>. Na primeira vez, o Mercado Pago pede
              para ativar: preencha o ramo e o site (pode usar o endereço deste site) e aceite os termos.
            </li>
            <li>
              Copie o <strong>Access Token</strong> (começa com <code className="font-mono">APP_USR-</code>). Não é a
              Public Key.
            </li>
            <li>Cole abaixo e salve. A gente confere o token com o Mercado Pago na hora.</li>
          </ol>

          <form action={action} className="mt-4">
            <label htmlFor="mp-token" className="field-label text-xs">
              Access Token de produção
            </label>
            <input
              id="mp-token"
              name="token"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="APP_USR-…"
              required
              className="field font-mono text-sm"
            />
            {state?.error && <p className="field-error">{state.error}</p>}
            {state?.ok && <p className="mt-2 text-sm font-medium text-emerald-800">{state.ok}</p>}
            <button className="btn-primary mt-3 min-h-11 px-6 text-sm" disabled={pending}>
              {pending ? 'Conferindo com o Mercado Pago…' : 'Salvar e ligar o cartão'}
            </button>
            <p className="mt-2 text-[0.7rem] leading-relaxed text-ink/50">
              O token fica guardado criptografado e nunca aparece de novo, nem aqui. Depois do casamento, apertem
              &quot;Desligar cartão&quot; e, se quiserem, apaguem a aplicação no Mercado Pago.
            </p>
          </form>

          <p className="mt-4 text-xs leading-relaxed text-ink/60">
            Depois de ligar: paguem uma cota de R$ 5 no cartão e confiram se aparece &quot;Cartão aprovado&quot; em
            Presentes. No Mercado Pago, vejam em <strong>Custos</strong> quem paga os juros quando o convidado parcela.
          </p>
        </>
      )}
    </div>
  );
}
