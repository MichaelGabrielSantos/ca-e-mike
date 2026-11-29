import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { scrapeProductPreview } from '@/lib/og-scraper';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  const url = new URL(req.url).searchParams.get('url')?.trim() ?? '';
  if (!url) return NextResponse.json({ imageUrl: null, title: null });
  const preview = await scrapeProductPreview(url);
  return NextResponse.json(preview);
}

