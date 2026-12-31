import { NextResponse } from 'next/server';
import { DbNotConfiguredError, rateLimit } from '@/lib/db';
import { clientIp } from '@/lib/auth';
import {
  cancelOwnClaim,
  claimGift,
  confirmOwnClaim,
  getSettings,
  listCustomGiftTitles,
  listOwnClaims,
  listPublicGifts,
  type ClaimGiftResult,
} from '@/lib/repo';
import { createCheckout, mercadoPagoEnabled, PaymentProviderError } from '@/lib/mercadopago';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const inviteCode = url.searchParams.get('convite')?.trim().toLowerCase() ?? '';
  const rawTokens = req.headers.get('x-claim-tokens') ?? '';
  const claimTokens = rawTokens
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    const [gifts, settings, myClaims, customGifts, card] = await Promise.all([
      listPublicGifts(),
      getSettings(),
      listOwnClaims({ inviteCode: inviteCode || undefined, claimTokens }),
      listCustomGiftTitles(),
      mercadoPagoEnabled(),
    ]);

    return NextResponse.json({
      gifts,
      pix: settings.pixKey
        ? {
            key: settings.pixKey,
            receiverName: settings.pixReceiverName,
            city: settings.pixCity,
          }
        : null,
      myClaims,
      /** Pagamento com cartão (Mercado Pago) disponível? */
      card,
      /** Presentes fora da lista já registrados (só o nome), para ninguém repetir */
      customGifts,
      // Endereço de entrega visível para quem tem o link da lista (decisão dos noivos: evita dúvida)
      deliveryAddress: settings.deliveryAddress || null,
    });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ gifts: [], pix: null, myClaims: [], card: false, customGifts: [], deliveryAddress: null, unavailable: true });
    }
    console.error('[gifts GET]', err);
    return NextResponse.json({ error: 'Erro ao carregar a lista.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length > 6_000) return NextResponse.json({ error: 'Requisição muito grande.' }, { status: 413 });

    let body: {
      giftId?: number | null;
      quantity?: number;
      mode?: string;
      payment?: string;
      symbolicAmountReais?: number;
      custom?: { title?: string; url?: string };
      note?: string;
      inviteCode?: string;
      editToken?: string;
      guestName?: string;
    };
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 });
    }

    const allowed = await rateLimit('gift_claim', await clientIp(), 20, 10 * 60);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Muitas tentativas seguidas. Aguarde alguns minutinhos e tente de novo 🙂' },
        { status: 429 },
      );
    }

    const result = await claimGift({
      giftId: body.giftId ?? null,
      quantity: body.quantity,
      mode: body.mode === 'full' ? 'full' : body.mode === 'quota' ? 'quota' : undefined,
      payment: body.payment === 'card' && (await mercadoPagoEnabled()) ? 'card' : 'pix',
      symbolicAmountReais: body.symbolicAmountReais,
      custom:
        body.custom && typeof body.custom === 'object'
          ? { title: String(body.custom.title ?? ''), url: String(body.custom.url ?? '') }
          : undefined,
      note: body.note,
      inviteCode: body.inviteCode,
      editToken: body.editToken,
      guestName: body.guestName,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    if (result.paymentMethod === 'card') {
      return await withCheckout(result, new URL(req.url).origin);
    }

    const deliveryAddress = result.needsAddress ? (await getSettings()).deliveryAddress || null : null;
    return NextResponse.json({ ...result, deliveryAddress });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json(
        { error: 'A lista de presentes ainda está sendo configurada. Tente novamente mais tarde!' },
        { status: 503 },
      );
    }
    console.error('[gifts POST]', err);
    return NextResponse.json({ error: 'Algo deu errado ao confirmar. Tenta de novo?' }, { status: 500 });
  }
}

/** Cota no cartão: cria o checkout do Mercado Pago. Se falhar, a reserva é desfeita na hora. */
async function withCheckout(result: Extract<ClaimGiftResult, { ok: true }>, origin: string) {
  try {
    const title =
      result.giftId === null
        ? 'Presente para Michael e Camila'
        : result.quantity > 1
          ? `${result.quantity} cotas: ${result.giftTitle}`
          : result.giftTitle;
    const { url } = await createCheckout({
      claimToken: result.claimToken,
      title,
      amountCents: result.amountCents,
      origin,
    });
    return NextResponse.json({ ...result, checkoutUrl: url, deliveryAddress: null });
  } catch (err) {
    await cancelOwnClaim(result.claimToken).catch(() => undefined);
    const msg =
      err instanceof PaymentProviderError
        ? err.message
        : 'Não foi possível abrir o pagamento com cartão agora.';
    console.error('[gifts POST checkout]', err);
    return NextResponse.json({ error: `${msg} Você pode tentar de novo ou usar o Pix 🙂` }, { status: 502 });
  }
}

export async function DELETE(req: Request) {
  try {
    const token = new URL(req.url).searchParams.get('token')?.trim() ?? '';
    if (!token) return NextResponse.json({ error: 'Token ausente.' }, { status: 400 });
    const result = await cancelOwnClaim(token);
    if (result === 'not_found') return NextResponse.json({ error: 'Reserva não encontrada.' }, { status: 404 });
    if (result === 'paid') {
      return NextResponse.json(
        { error: 'Esse pagamento no cartão já foi aprovado. Se precisar de estorno, fala com os noivos 🙂' },
        { status: 409 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ error: 'Indisponível.' }, { status: 503 });
    }
    console.error('[gifts DELETE]', err);
    return NextResponse.json({ error: 'Erro ao cancelar reserva.' }, { status: 500 });
  }
}


/** Convidado confirma "já comprei" numa reserva de loja. */
export async function PATCH(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { token?: string };
    const token = String(body.token ?? '').trim();
    if (!token) return NextResponse.json({ error: 'Token ausente.' }, { status: 400 });

    const allowed = await rateLimit('gift_confirm', await clientIp(), 30, 10 * 60);
    if (!allowed) {
      return NextResponse.json({ error: 'Muitas tentativas seguidas. Aguarde alguns minutinhos 🙂' }, { status: 429 });
    }

    const result = await confirmOwnClaim(token);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ error: 'Indisponível.' }, { status: 503 });
    }
    console.error('[gifts PATCH]', err);
    return NextResponse.json({ error: 'Erro ao confirmar. Tenta de novo?' }, { status: 500 });
  }
}
