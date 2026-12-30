/**
 * Pagamento com cartão via Mercado Pago Checkout Pro (sem SDK, só fetch).
 *
 * Configuração: variável de ambiente MP_ACCESS_TOKEN com o "Access Token" de PRODUÇÃO
 * (Mercado Pago Developers → Suas integrações → Credenciais de produção).
 * Sem a variável, a opção de cartão simplesmente não aparece no site.
 *
 * Segurança: o status do pagamento nunca vem do navegador nem do corpo do webhook;
 * sempre consultamos a API do Mercado Pago com o nosso token antes de marcar como pago.
 */

const API = 'https://api.mercadopago.com';

/** Tempo que uma cota paga no cartão fica reservada esperando o pagamento. */
export const CARD_HOLD_MINUTES = 60;

function token(): string {
  return (process.env.MP_ACCESS_TOKEN ?? '').trim();
}

export function mercadoPagoEnabled(): boolean {
  return token().length > 10;
}

export interface CheckoutInput {
  claimToken: string;
  title: string;
  amountCents: number;
  /** Origem pública do site (https://...) para retorno e notificações */
  origin: string;
}

export class PaymentProviderError extends Error {}

export async function createCheckout(input: CheckoutInput): Promise<{ url: string; preferenceId: string }> {
  if (!mercadoPagoEnabled()) throw new PaymentProviderError('Cartão não configurado.');
  const amount = Math.round(input.amountCents) / 100;
  if (!(amount >= 1)) throw new PaymentProviderError('Valor inválido para pagamento.');

  const https = input.origin.startsWith('https://');
  const returnUrl = `${input.origin}/presentes?pagamento=retorno`;
  const expires = new Date(Date.now() + CARD_HOLD_MINUTES * 60_000).toISOString();

  const base: Record<string, unknown> = {
    items: [
      {
        id: 'presente',
        title: input.title.slice(0, 120),
        quantity: 1,
        unit_price: amount,
        currency_id: 'BRL',
      },
    ],
    external_reference: input.claimToken,
    metadata: { claim_token: input.claimToken },
    back_urls: { success: returnUrl, failure: returnUrl, pending: returnUrl },
    expires: true,
    expiration_date_to: expires,
    ...(https
      ? { auto_return: 'approved', notification_url: `${input.origin}/api/payments/mercadopago` }
      : {}),
  };

  // O Pix fica de fora do checkout de propósito: Pix direto pela chave dos noivos não tem taxa.
  // Boleto também (demora dias e a reserva da cota expira antes).
  const withExclusions = {
    ...base,
    payment_methods: {
      excluded_payment_types: [{ id: 'ticket' }],
      excluded_payment_methods: [{ id: 'pix' }],
      installments: 12,
    },
  };

  let res = await postPreference(withExclusions);
  if (res.status === 400) {
    // Se o Mercado Pago recusar alguma exclusão, cria sem elas (melhor aceitar Pix lá do que falhar)
    res = await postPreference({ ...base, payment_methods: { installments: 12 } });
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.error('[mercadopago] preference', res.status, detail.slice(0, 500));
    throw new PaymentProviderError('Não foi possível abrir o pagamento com cartão agora.');
  }
  const data = (await res.json()) as { id?: string; init_point?: string };
  if (!data.init_point || !data.id) throw new PaymentProviderError('Resposta inesperada do Mercado Pago.');
  return { url: data.init_point, preferenceId: data.id };
}

function postPreference(body: unknown): Promise<Response> {
  return fetch(`${API}/checkout/preferences`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
}

export interface ProviderPayment {
  id: string;
  status: string; // approved | pending | in_process | rejected | cancelled | refunded | charged_back
  amountCents: number;
  currency: string;
  externalReference: string | null;
}

/** Consulta o pagamento direto na API (fonte da verdade). null = não encontrado. */
export async function getPayment(paymentId: string): Promise<ProviderPayment | null> {
  if (!mercadoPagoEnabled()) return null;
  if (!/^\d{1,20}$/.test(paymentId)) return null;
  const res = await fetch(`${API}/v1/payments/${paymentId}`, {
    headers: { Authorization: `Bearer ${token()}` },
    cache: 'no-store',
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new PaymentProviderError(`Mercado Pago respondeu ${res.status}`);
  const p = (await res.json()) as {
    id: number | string;
    status: string;
    transaction_amount: number;
    currency_id: string;
    external_reference: string | null;
  };
  return {
    id: String(p.id),
    status: String(p.status),
    amountCents: Math.round(Number(p.transaction_amount) * 100),
    currency: String(p.currency_id),
    externalReference: p.external_reference ? String(p.external_reference) : null,
  };
}
