import { NextResponse } from 'next/server';

export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const clean = (code ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16);
  const target = new URL('/', req.url);
  if (clean) target.searchParams.set('convite', clean);
  return NextResponse.redirect(target);
}

