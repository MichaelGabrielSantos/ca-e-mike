import { NextResponse } from 'next/server';
import { DbNotConfiguredError, rateLimit } from '@/lib/db';
import { clientIp } from '@/lib/auth';
import { applyCardPayment, getCardClaimForCheckout, getClaimStatusByToken } from '@/lib/repo';
import { createCheckout, getPayment, mercadoPagoEnabled, PaymentProviderError } from '@/lib/mercadopago';

export const dynamic = 'force-dynamic';

/**
 * Webhook do Mercado Pago. O corpo da notificação NÃO é confiável: usamos só o id do pagamento
 * e consultamos a API do Mercado Pago com o nosso token para saber o status real.
 * Formatos aceitos: JSON { type: 'payment', data: { id } }, ?type=payment&data.id=…, ?topic=payment&id=…
 */
export async function POST(req: Request) {
  if (!(await mercadoPagoEnabled())) return NextResponse.json({ ok: true });
  const url = new URL(req.url);
  let body: { type?: string; action?: string; topic?: string; data?: { id?: string | number } } = {};
  try {
    const raw = await req.text();
    if (raw.length < 20_000 && raw) body = JSON.parse(raw);
  } catch {
    /* corpo vazio ou inválido: tenta pela query string */
  }

  const type = body.type ?? body.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '';
  const id = String(body.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '');
  if (!type.startsWith('payment') || !/^\d{1,20}$/.test(id)) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const allowed = await rateLimit('mp_webhook', await clientIp(), 300, 10 * 60);
    if (!allowed) return NextResponse.json({ error: 'rate' }, { status: 429 });
    const payment = await getPayment(id);
    if (!payment) return NextResponse.json({ ok: true, ignored: true });
    const outcome = await applyCardPayment(payment);
    return NextResponse.json({ ok: true, outcome });
  } catch (err) {
    console.error('[mercadopago webhook]', err);
    // 500 faz o Mercado Pago tentar de novo mais tarde
    return NextResponse.json({ error: 'Erro.' }, { status: 500 });
  }
}

/**
 * Retorno do checkout: a tela chama com ?payment_id=…&token=… para confirmar na hora,
 * sem depender do webhook chegar primeiro. Também funciona só com ?token=… (consulta o status).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get('token')?.trim() ?? '';
  const paymentId = url.searchParams.get('payment_id')?.trim() ?? '';
  try {
    const allowed = await rateLimit('mp_return', await clientIp(), 60, 10 * 60);
    if (!allowed) return NextResponse.json({ error: 'Muitas tentativas. Aguarde um pouquinho.' }, { status: 429 });

    let providerStatus: string | null = null;
    if (/^\d{1,20}$/.test(paymentId) && (await mercadoPagoEnabled())) {
      const payment = await getPayment(paymentId);
      if (payment && payment.externalReference === token) {
        providerStatus = payment.status;
        await applyCardPayment(payment);
      }
    }
    const status = await getClaimStatusByToken(token);
    if (!status) return NextResponse.json({ error: 'Registro não encontrado.' }, { status: 404 });
    return NextResponse.json({ ...status, providerStatus });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) return NextResponse.json({ error: 'Indisponível.' }, { status: 503 });
    console.error('[mercadopago return]', err);
    return NextResponse.json({ error: 'Não foi possível verificar o pagamento agora.' }, { status: 500 });
  }
}

/** "Tentar pagar de novo": abre um novo checkout para uma cota no cartão ainda pendente. */
export async function PUT(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { token?: string };
    const token = String(body.token ?? '').trim();
    if (!(await mercadoPagoEnabled())) return NextResponse.json({ error: 'Cartão indisponível.' }, { status: 503 });
    const allowed = await rateLimit('mp_retry', await clientIp(), 20, 10 * 60);
    if (!allowed) return NextResponse.json({ error: 'Muitas tentativas. Aguarde um pouquinho.' }, { status: 429 });

    const claim = await getCardClaimForCheckout(token);
    if (!claim.ok) return NextResponse.json({ error: claim.error }, { status: claim.status });
    const { url } = await createCheckout({
      claimToken: token,
      title: claim.title,
      amountCents: claim.amountCents,
      origin: new URL(req.url).origin,
    });
    return NextResponse.json({ checkoutUrl: url });
  } catch (err) {
    if (err instanceof PaymentProviderError) return NextResponse.json({ error: err.message }, { status: 502 });
    if (err instanceof DbNotConfiguredError) return NextResponse.json({ error: 'Indisponível.' }, { status: 503 });
    console.error('[mercadopago retry]', err);
    return NextResponse.json({ error: 'Não foi possível abrir o pagamento agora.' }, { status: 500 });
  }
}
