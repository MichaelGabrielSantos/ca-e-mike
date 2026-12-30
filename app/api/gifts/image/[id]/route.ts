import { DbNotConfiguredError } from '@/lib/db';
import { getGiftImage } from '@/lib/repo';

export const dynamic = 'force-dynamic';

/**
 * Serve a foto de um presente enviada pelo painel (guardada no banco).
 * O link vem com ?v=<hash da imagem>, então pode ficar em cache "para sempre":
 * trocar a foto muda o link.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const img = await getGiftImage(Number(id));
    if (!img) return new Response('Não encontrada.', { status: 404 });
    const versioned = new URL(req.url).searchParams.has('v');
    return new Response(new Uint8Array(img.data), {
      headers: {
        'Content-Type': img.type,
        'Content-Length': String(img.data.length),
        'Cache-Control': versioned ? 'public, max-age=31536000, s-maxage=31536000, immutable' : 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) return new Response('Indisponível.', { status: 503 });
    console.error('[gifts/image]', err);
    return new Response('Erro.', { status: 500 });
  }
}
