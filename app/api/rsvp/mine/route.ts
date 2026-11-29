import { NextResponse } from 'next/server';
import { DbNotConfiguredError } from '@/lib/db';
import { getOwnRsvp } from '@/lib/repo';

export const dynamic = 'force-dynamic';

/** Retorna apenas a confirmação dona do token ou vinculada ao código único do convite. */
export async function GET(req: Request) {
  const token = req.headers.get('x-edit-token') ?? '';
  const code = new URL(req.url).searchParams.get('convite')?.trim().toLowerCase() ?? '';
  if (!token && !code) return NextResponse.json({ error: 'Não encontrado.' }, { status: 404 });
  try {
    const rsvp = await getOwnRsvp(token, code || undefined);
    if (!rsvp) return NextResponse.json({ error: 'Não encontrado.' }, { status: 404 });
    return NextResponse.json({ rsvp });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) return NextResponse.json({ error: 'Indisponível.' }, { status: 503 });
    console.error('[rsvp/mine]', err);
    return NextResponse.json({ error: 'Erro.' }, { status: 500 });
  }
}
