import { NextResponse } from 'next/server';
import { DbNotConfiguredError } from '@/lib/db';
import { getInvite, getSettings } from '@/lib/repo';

export const dynamic = 'force-dynamic';

/**
 * Configuração pública do RSVP: se está aberto e quantos acompanhantes
 * são permitidos (para o convite informado ou o limite padrão).
 * Não expõe nenhum dado de convidados além do rótulo do próprio convite.
 */
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get('convite') ?? '';
  try {
    const settings = await getSettings();
    const invite = code ? await getInvite(code.toLowerCase()) : null;
    return NextResponse.json({
      rsvpOpen: settings.rsvpOpen,
      maxCompanions: invite ? invite.maxCompanions : settings.defaultMaxCompanions,
      invite: invite ? { code: invite.code, label: invite.label } : null,
    });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ rsvpOpen: true, maxCompanions: 1, invite: null, unavailable: true });
    }
    console.error('[config]', err);
    return NextResponse.json({ error: 'Erro.' }, { status: 500 });
  }
}

