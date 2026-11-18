import { NextResponse } from 'next/server';
import { DbNotConfiguredError } from '@/lib/db';
import { getOwnRsvp } from '@/lib/repo';

export const dynamic = 'force-dynamic';

/** Retorna apenas a confirmação dona do token enviado no header. */
export async function GET(req: Request) {
  const token = req.headers.get('x-edit-token') ?? '';
  if (!token) return NextResponse.json({ error: 'Não encontrado.' }, { status: 404 });
  try {
    const rsvp = await getOwnRsvp(token);
    if (!rsvp) return NextResponse.json({ error: 'Não encontrado.' }, { status: 404 });
    return NextResponse.json({ rsvp });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) return NextResponse.json({ error: 'Indisponível.' }, { status: 503 });
    console.error('[rsvp/mine]', err);
    return NextResponse.json({ error: 'Erro.' }, { status: 500 });
  }
}

