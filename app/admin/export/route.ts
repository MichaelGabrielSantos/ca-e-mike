import { isAdmin } from '@/lib/auth';
import { listRsvps } from '@/lib/repo';
import { PRICING } from '@/lib/rsvp';

export const dynamic = 'force-dynamic';

function cell(v: string | number | null | undefined): string {
  let s = String(v ?? '');
  // Evita injeção de fórmulas ao abrir no Excel/Sheets
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET() {
  if (!(await isAdmin())) return new Response('Não autorizado', { status: 401 });
  const rows = await listRsvps();
  const header = ['Nome', 'WhatsApp', 'Vai?', 'Adultos (total)', 'Crianças', 'Acompanhantes', 'Valor estimado (R$)', 'Convite', 'Recado', 'Atualizado em'];
  const lines = rows.map((r) => {
    const adults = r.attending ? 1 + r.extraAdults : 0;
    const kids = r.attending ? r.children : 0;
    return [
      r.fullName,
      r.whatsapp,
      r.attending ? 'Sim' : 'Não',
      adults,
      kids,
      r.companionNames.join('; '),
      adults * PRICING.adult + kids * PRICING.child,
      r.inviteLabel ?? '',
      r.message ?? '',
      new Date(r.updatedAt).toLocaleString('pt-BR'),
    ]
      .map(cell)
      .join(';');
  });
  const csv = '\uFEFF' + [header.map(cell).join(';'), ...lines].join('\r\n');
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="confirmacoes-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

