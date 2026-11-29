/**
 * Extrai automaticamente foto (og:image / twitter:image / JSON-LD / Amazon)
 * e título a partir do link de um produto em lojas online.
 */

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function matchMeta(html: string, attrValue: string): string | null {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name|itemprop)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const m1 = html.match(re1);
  if (m1?.[1]) return decodeEntities(m1[1]);

  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name|itemprop)=["']${escaped}["']`,
    'i',
  );
  const m2 = html.match(re2);
  if (m2?.[1]) return decodeEntities(m2[1]);

  return null;
}

export async function scrapeProductPreview(rawUrl: string): Promise<{
  imageUrl: string | null;
  title: string | null;
}> {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { imageUrl: null, title: null };
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);

    const res = await fetch(parsed.toString(), {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8',
      },
    }).finally(() => clearTimeout(timer));

    if (!res.ok) return { imageUrl: null, title: null };

    // Lê apenas os primeiros ~250 KB (onde ficam <head>, JSON-LD e imagem principal)
    const reader = res.body?.getReader();
    let html = '';
    if (reader) {
      const decoder = new TextDecoder();
      let bytes = 0;
      while (bytes < 260_000) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        bytes += value.byteLength;
        html += decoder.decode(value, { stream: true });
      }
      await reader.cancel().catch(() => {});
    } else {
      html = (await res.text()).slice(0, 260_000);
    }

    let img =
      matchMeta(html, 'og:image:secure_url') ||
      matchMeta(html, 'og:image') ||
      matchMeta(html, 'twitter:image') ||
      matchMeta(html, 'twitter:image:src') ||
      matchMeta(html, 'image');

    // Fallback específico para páginas da Amazon (landingImage / data-old-hires)
    if (!img) {
      const amzHires = html.match(/data-old-hires=["'](https:\/\/[^"']+)["']/i);
      const amzDyn = html.match(/data-a-dynamic-image=["']\{&quot;(https:\/\/[^&"']+)/i);
      img = amzHires?.[1] ?? amzDyn?.[1] ?? null;
    }

    // Fallback JSON-LD ("image": "https://...")
    if (!img) {
      const ldImg = html.match(/"image"\s*:\s*(?:\[\s*)?"(https?:\/\/[^"\\]+)"/i);
      if (ldImg?.[1]) img = decodeEntities(ldImg[1]);
    }

    let resolvedImg: string | null = null;
    if (img) {
      try {
        resolvedImg = new URL(img, parsed).toString();
      } catch {
        resolvedImg = null;
      }
    }

    const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
    const title =
      matchMeta(html, 'og:title') ||
      matchMeta(html, 'twitter:title') ||
      (titleTag ? decodeEntities(titleTag) : null);

    return {
      imageUrl: resolvedImg,
      title: title ? title.slice(0, 120) : null,
    };
  } catch {
    return { imageUrl: null, title: null };
  }
}

