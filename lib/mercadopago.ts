/**
 * Pagamento com cartão via Mercado Pago Checkout Pro (sem SDK, só fetch).
 *
 * Configuração: o "Access Token" de PRODUÇÃO é colado no painel /admin (Configurações → Cartão)
 * e fica criptografado no banco. A variável MP_ACCESS_TOKEN na Vercel continua valendo como alternativa.
 * Sem token, a opção de cartão simplesmente não aparece no site.
 *
 * Segurança: o status do pagamento nunca vem do navegador nem do corpo do webhook;
 * sempre consultamos a API do Mercado Pago com o nosso token antes de marcar como pago.
 */

import { readMercadoPagoToken } from './mpToken';

const API = 'https://api.mercadopago.com';

/** Tempo que uma cota paga no cartão fica reservada esperando o pagamento. */
export const CARD_HOLD_MINUTES = 60;

let cached: { token: string; at: number } | null = null;

/** Token do painel (banco) ou, na falta dele, da variável de ambiente. Cache curto por instância. */
async function token(): Promise<string> {
  if (cached && Date.now() - cached.at < 30_000) return cached.token;
  let t = '';
  try {
    t = (await readMercadoPagoToken()).token ?? '';
  } catch {
    /* sem banco: cai para a variável de ambiente */
  }
  if (!t) t = (process.env.MP_ACCESS_TOKEN ?? '').trim();
  cached = { token: t, at: Date.now() };
  return t;
}

export function clearMercadoPagoCache(): void {
  cached = null;
}

export async function mercadoPagoEnabled(): Promise<boolean> {
  return (await token()).length > 10;
}

export function looksLikeAccessToken(t: string): boolean {
  return /^(APP_USR|TEST)-[A-Za-z0-9_-]{20,200}$/.test(t);
}

/** Confere o token direto no Mercado Pago e devolve a conta dona dele. */
export async function verifyAccessToken(
  t: string,
): Promise<{ ok: true; account: string; live: boolean } | { ok: false; error: string }> {
  if (!looksLikeAccessToken(t)) {
    return { ok: false, error: 'Isso não parece um Access Token. Ele começa com APP_USR- (produção) ou TEST- (teste).' };
  }
  try {
    const res = await fetch(`${API}/users/me`, {
      headers: { Authorization: `Bearer ${t}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, error: 'O Mercado Pago recusou esse token. Copie de novo o Access Token (não a Public Key).' };
    }
    if (!res.ok) return { ok: false, error: 'Não foi possível falar com o Mercado Pago agora. Tente de novo em instantes.' };
    const u = (await res.json()) as { id?: number; nickname?: string; email?: string; site_id?: string };
    if (u.site_id && u.site_id !== 'MLB') {
      return { ok: false, error: 'Essa conta do Mercado Pago não é do Brasil (os pagamentos são em reais).' };
    }
    const account = [u.nickname, u.email].filter(Boolean).join(' · ') || `conta ${u.id ?? ''}`.trim();
    return { ok: true, account, live: t.startsWith('APP_USR-') };
  } catch {
    return { ok: false, error: 'Não foi possível falar com o Mercado Pago agora. Tente de novo em instantes.' };
  }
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
  if (!(await mercadoPagoEnabled())) throw new PaymentProviderError('Cartão não configurado.');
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

async function postPreference(body: unknown): Promise<Response> {
  return fetch(`${API}/checkout/preferences`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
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
  if (!(await mercadoPagoEnabled())) return null;
  if (!/^\d{1,20}$/.test(paymentId)) return null;
  const res = await fetch(`${API}/v1/payments/${paymentId}`, {
    headers: { Authorization: `Bearer ${await token()}` },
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
