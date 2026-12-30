import { NextResponse } from 'next/server';
import { DbNotConfiguredError } from '@/lib/db';
import { getInvite, getOwnRsvp, getSettings } from '@/lib/repo';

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
    const token = req.headers.get('x-edit-token')?.trim() ?? '';
    // Só diz SE respondeu (sim/não), nada mais. Para o site lembrar quem ainda precisa confirmar.
    const own = token || invite ? await getOwnRsvp(token, invite?.code).catch(() => null) : null;
    return NextResponse.json({
      rsvp: own ? { attending: own.attending } : null,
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
      return NextResponse.json({ rsvpOpen: true, maxCompanions: 0, invite: null, pix: null, rsvp: null, unavailable: true });
    }
    console.error('[config]', err);
    return NextResponse.json({ error: 'Erro.' }, { status: 500 });
  }
}
