import { NextResponse } from 'next/server';
import { DbNotConfiguredError } from '@/lib/db';
import { getInvite, getSettings } from '@/lib/repo';

export const dynamic = 'force-dynamic';

/**
 * Configuração pública do convite:
 * - Se o RSVP está aberto e quantos acompanhantes são permitidos
 * - Nome do convidado quando acessa com ?convite=codigo
 * - Dados públicos do Pix para a seção de presentes
 */
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get('convite')?.trim().toLowerCase() ?? '';
  try {
    const settings = await getSettings();
    const invite = code ? await getInvite(code) : null;
    return NextResponse.json({
      rsvpOpen: settings.rsvpOpen,
      maxCompanions: invite ? invite.maxCompanions : settings.defaultMaxCompanions,
      invite: invite ? { code: invite.code, label: invite.label, maxCompanions: invite.maxCompanions } : null,
      pix: settings.pixKey
        ? {
            key: settings.pixKey,
            receiverName: settings.pixReceiverName,
            city: settings.pixCity,
          }
        : null,
    });
  } catch (err) {
    if (err instanceof DbNotConfiguredError) {
      return NextResponse.json({ rsvpOpen: true, maxCompanions: 0, invite: null, pix: null, unavailable: true });
    }
    console.error('[config]', err);
    return NextResponse.json({ error: 'Erro.' }, { status: 500 });
  }
}
