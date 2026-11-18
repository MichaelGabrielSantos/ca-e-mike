import { NextResponse } from 'next/server';
import { DbNotConfiguredError, rateLimit } from '@/lib/db';
import { clientIp } from '@/lib/auth';
import { saveRsvp } from '@/lib/repo';
import type { RsvpPayload } from '@/lib/rsvp';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length > 8_000) return NextResponse.json({ error: 'Requisição muito grande.' }, { status: 413 });

    let body: RsvpPayload;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 });
    }
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Requisição inválida.' }, { status: 400 });

    const allowed = await rateLimit('rsvp', await clientIp(), 15, 10 * 60);
    if (!allowed) {
      return NextResponse.json({ error: 'Muitas tentativas seguidas. Respira e tenta de novo em alguns minutos 🙂' }, { status: 429 });
    }

    const result = await saveRsvp(body);
    if (!result.ok) return NextResponse.json({ error: result.error, fields: result.fields }, { status: result.status });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ error: 'O formulário ainda está sendo configurado. Tenta de novo mais tarde!' }, { status: 503 });
    }
    console.error('[rsvp] erro ao salvar', err);
    return NextResponse.json({ error: 'Algo deu errado do nosso lado. Tenta de novo em instantes?' }, { status: 500 });
  }
}

