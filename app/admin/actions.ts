'use server';

import { revalidatePath } from 'next/cache';
import { checkPassword, clientIp, endSession, isAdmin, startSession, adminConfig } from '@/lib/auth';
import { clearRateLimit, rateLimit } from '@/lib/db';
import { createInvite, deleteInvite, deleteRsvp, updateSettings } from '@/lib/repo';

export type ActionState = { error?: string; ok?: string } | undefined;

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('Não autorizado.');
}

export async function loginAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!adminConfig().configured) {
    return { error: 'Defina ADMIN_PASSWORD (8+ caracteres) e SESSION_SECRET (16+) nas variáveis de ambiente.' };
  }
  const ip = await clientIp();
  try {
    const allowed = await rateLimit('login', ip, 5, 15 * 60);
    if (!allowed) return { error: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.' };
  } catch {
    return { error: 'Banco de dados indisponível. Confira a DATABASE_URL.' };
  }
  const password = String(form.get('password') ?? '');
  if (!checkPassword(password)) {
    await new Promise((r) => setTimeout(r, 400));
    return { error: 'Senha incorreta.' };
  }
  await clearRateLimit('login', ip).catch(() => {});
  await startSession();
  revalidatePath('/admin');
  return { ok: 'ok' };
}

export async function logoutAction(): Promise<void> {
  await endSession();
  revalidatePath('/admin');
}

export async function saveSettingsAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const max = Number(form.get('defaultMaxCompanions'));
  const open = form.get('rsvpOpen') === 'on';
  if (!Number.isInteger(max) || max < 0 || max > 12) return { error: 'Limite deve ser entre 0 e 12.' };
  await updateSettings({ defaultMaxCompanions: max, rsvpOpen: open });
  revalidatePath('/admin');
  return { ok: 'Configurações salvas.' };
}

export async function createInviteAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const label = String(form.get('label') ?? '');
  const max = Number(form.get('maxCompanions'));
  if (!Number.isInteger(max) || max < 0 || max > 12) return { error: 'Acompanhantes deve ser entre 0 e 12.' };
  try {
    const inv = await createInvite(label, max);
    revalidatePath('/admin');
    return { ok: `Convite criado: ${inv.code}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function deleteInviteAction(code: string): Promise<void> {
  await requireAdmin();
  await deleteInvite(code);
  revalidatePath('/admin');
}

export async function deleteRsvpAction(id: number): Promise<void> {
  await requireAdmin();
  await deleteRsvp(id);
  revalidatePath('/admin');
}

