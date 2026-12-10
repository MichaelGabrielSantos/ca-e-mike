'use server';

import { revalidatePath } from 'next/cache';
import { checkPassword, clientIp, endSession, isAdmin, startSession, adminConfig } from '@/lib/auth';
import { clearRateLimit, rateLimit } from '@/lib/db';
import { describePixKey } from '@/lib/pix';
import {
  createGift,
  createInvite,
  deleteGift,
  deleteGiftClaimAdmin,
  deleteInvite,
  deleteRsvp,
  toggleGiftActive,
  updateInviteLabel,
  updateInviteMaxCompanions,
  updateRsvpAdmin,
  updateSettings,
} from '@/lib/repo';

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
  const pixKey = String(form.get('pixKey') ?? '');
  const pixReceiverName = String(form.get('pixReceiverName') ?? '');
  const pixCity = String(form.get('pixCity') ?? '');

  if (!Number.isInteger(max) || max < 0 || max > 12) return { error: 'Limite deve ser entre 0 e 12.' };
  await updateSettings({
    defaultMaxCompanions: max,
    rsvpOpen: open,
    pixKey,
    pixReceiverName,
    pixCity,
  });
  revalidatePath('/admin');
  if (!pixKey.trim()) return { ok: 'Configurações salvas (sem chave Pix: as cotas não mostram Pix Copia e Cola).' };
  return { ok: `Configurações salvas! Chave Pix interpretada como: ${describePixKey(pixKey)}. Teste um Pix de R$ 1 antes de divulgar.` };
}

export async function createInviteAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const label = String(form.get('label') ?? '');
  const phone = String(form.get('phone') ?? '');
  const max = Number(form.get('maxCompanions'));
  if (!Number.isInteger(max) || max < 0 || max > 12) return { error: 'Acompanhantes deve ser entre 0 e 12.' };
  try {
    const inv = await createInvite(label, max, phone);
    revalidatePath('/admin');
    return { ok: `Convite criado para ${inv.label} (/c/${inv.code})` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function updateInviteLabelAction(code: string, label: string): Promise<{ error?: string }> {
  await requireAdmin();
  try {
    await updateInviteLabel(code, label);
    revalidatePath('/admin');
    return {};
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function updateInviteCompanionsAction(code: string, maxCompanions: number): Promise<void> {
  await requireAdmin();
  await updateInviteMaxCompanions(code, maxCompanions);
  revalidatePath('/admin');
}

export async function deleteInviteAction(code: string): Promise<void> {
  await requireAdmin();
  await deleteInvite(code);
  revalidatePath('/admin');
}

export async function updateRsvpAdminAction(
  id: number,
  data: {
    fullName: string;
    attending: boolean;
    extraAdults: number;
    children: number;
    companionNames: string[];
  },
): Promise<{ error?: string }> {
  await requireAdmin();
  try {
    await updateRsvpAdmin(id, data);
    revalidatePath('/admin');
    return {};
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function deleteRsvpAction(id: number): Promise<void> {
  await requireAdmin();
  await deleteRsvp(id);
  revalidatePath('/admin');
}

export async function createGiftAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const kind = String(form.get('kind') ?? 'quota') === 'product' ? 'product' : 'quota';
  const title = String(form.get('title') ?? '');
  const description = String(form.get('description') ?? '');
  const emoji = String(form.get('emoji') ?? '');
  const priceReais = Number(String(form.get('priceReais') ?? '0').replace(',', '.'));
  const totalSlots = Number(form.get('totalSlots') ?? 1);
  const productUrl = String(form.get('productUrl') ?? '');
  const imageUrl = String(form.get('imageUrl') ?? '');

  try {
    const gift = await createGift({
      title,
      description,
      kind,
      priceReais,
      totalSlots,
      productUrl,
      imageUrl,
      emoji,
    });
    revalidatePath('/admin');
    return { ok: `Presente adicionado: "${gift.title}"` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function seedSampleGiftAction(): Promise<void> {
  await requireAdmin();
  await createGift({
    title: 'Coberta para o noivo dormir sempre coberto de razão',
    description: 'Item raríssimo no mercado, mas a gente não perde a esperança.',
    kind: 'quota',
    priceReais: 50,
    totalSlots: 6,
    emoji: '🛌',
  });
  revalidatePath('/admin');
}

export async function toggleGiftAction(id: number, active: boolean): Promise<void> {
  await requireAdmin();
  await toggleGiftActive(id, active);
  revalidatePath('/admin');
}

export async function deleteGiftAction(id: number): Promise<void> {
  await requireAdmin();
  await deleteGift(id);
  revalidatePath('/admin');
}

export async function deleteGiftClaimAction(id: number): Promise<void> {
  await requireAdmin();
  await deleteGiftClaimAdmin(id);
  revalidatePath('/admin');
}
