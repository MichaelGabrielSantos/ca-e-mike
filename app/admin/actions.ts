'use server';

import { revalidatePath } from 'next/cache';
import { checkPassword, clientIp, endSession, isAdmin, startSession, adminConfig } from '@/lib/auth';
import { clearRateLimit, rateLimit } from '@/lib/db';
import { describePixKey } from '@/lib/pix';
import type { MessageKind } from '@/lib/messages';
import {
  confirmClaimAdmin,
  createGift,
  createInvite,
  createInvitesBulk,
  moveGift,
  setInviteSent,
  updateGift,
  updateInvitePhone,
  type GiftInput,
  deleteGift,
  deleteGiftClaimAdmin,
  deleteInvite,
  deleteRsvp,
  toggleGiftActive,
  type StoreLink,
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
  const deliveryAddress = String(form.get('deliveryAddress') ?? '');

  if (!Number.isInteger(max) || max < 0 || max > 12) return { error: 'Limite deve ser entre 0 e 12.' };
  await updateSettings({
    defaultMaxCompanions: max,
    rsvpOpen: open,
    pixKey,
    pixReceiverName,
    pixCity,
    deliveryAddress,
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

/** "1.000,50" → 1000.5 · "1.000" → 1000 · "1000.5" → 1000.5 · "50" → 50 */
function num(v: FormDataEntryValue | null): number {
  const t = String(v ?? '').trim().replace(/[R$\s]/g, '');
  const n = t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t;
  return Number(n) || 0;
}

/** Lê o formulário de presente (o mesmo para criar e editar). */
function giftInputFromForm(form: FormData, editing: boolean): GiftInput {
  const rawKind = String(form.get('kind') ?? 'quota');
  const kind = rawKind === 'product' || rawKind === 'hybrid' ? rawKind : 'quota';
  const image = form.get('imageUrl');
  return {
    title: String(form.get('title') ?? ''),
    description: String(form.get('description') ?? ''),
    kind,
    totalReais: num(form.get('totalReais')),
    quotaCount: Number(form.get('quotaCount') ?? 0),
    quotaReais: num(form.get('quotaReais')),
    units: Number(form.get('units') ?? 1),
    storeLinks: parseLinksField(form.get('storeLinks')),
    // Na edição, o campo só vem quando a foto foi trocada/removida
    imageUrl: editing && image === null ? undefined : String(image ?? ''),
    emoji: String(form.get('emoji') ?? ''),
  };
}

export async function createGiftAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  try {
    const gift = await createGift(giftInputFromForm(form, false));
    revalidatePath('/admin');
    revalidatePath('/presentes');
    const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const extra = gift.kind === 'hybrid' ? `: ${gift.totalSlots} cotas de ${brl(gift.priceCents)}` : '';
    return { ok: `Presente adicionado: "${gift.title}"${extra}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function updateGiftAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = Number(form.get('id'));
  try {
    await updateGift(id, giftInputFromForm(form, true));
    revalidatePath('/admin');
    revalidatePath('/presentes');
    return { ok: 'Presente atualizado!' };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function moveGiftAction(id: number, direction: -1 | 1): Promise<void> {
  await requireAdmin();
  await moveGift(id, direction === -1 ? -1 : 1);
  revalidatePath('/admin');
  revalidatePath('/presentes');
}

export async function seedSampleGiftAction(): Promise<void> {
  await requireAdmin();
  await createGift({
    title: 'Coberta para o noivo dormir sempre coberto de razão',
    description: 'Item raríssimo no mercado, mas a gente não perde a esperança.',
    kind: 'quota',
    quotaReais: 50,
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

function parseLinksField(raw: FormDataEntryValue | null): StoreLink[] {
  try {
    const parsed = JSON.parse(String(raw ?? '[]'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function confirmGiftClaimAction(id: number): Promise<ActionState> {
  await requireAdmin();
  const res = await confirmClaimAdmin(id);
  revalidatePath('/admin');
  return res.ok ? { ok: 'Marcado como comprado.' } : { error: res.error };
}

export async function saveMessagesAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const messages = {
    invite: String(form.get('msg_invite') ?? ''),
    reminder: String(form.get('msg_reminder') ?? ''),
    gifts: String(form.get('msg_gifts') ?? ''),
  };
  for (const [k, v] of Object.entries(messages)) {
    if (v.trim() && !v.includes('{link}')) {
      return { error: `A mensagem "${k === 'invite' ? 'Convite' : k === 'reminder' ? 'Lembrete' : 'Presentes'}" precisa ter {link} em algum lugar.` };
    }
  }
  await updateSettings({ messages });
  revalidatePath('/admin');
  return { ok: 'Mensagens salvas!' };
}

export async function markInviteSentAction(code: string, kind: MessageKind, sent: boolean): Promise<void> {
  await requireAdmin();
  if (kind !== 'invite' && kind !== 'reminder' && kind !== 'gifts') return;
  await setInviteSent(code, kind, sent);
  revalidatePath('/admin');
}

export async function updateInvitePhoneAction(code: string, phone: string): Promise<{ error?: string }> {
  await requireAdmin();
  try {
    await updateInvitePhone(code, phone);
    revalidatePath('/admin');
    return {};
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function createInvitesBulkAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const text = String(form.get('bulk') ?? '');
  const max = Number(form.get('maxCompanions'));
  if (!Number.isInteger(max) || max < 0 || max > 12) return { error: 'Acompanhantes deve ser entre 0 e 12.' };
  if (text.length > 20_000) return { error: 'Lista grande demais: mande em partes de até 200 linhas.' };
  try {
    const { created, skipped } = await createInvitesBulk(text, max);
    revalidatePath('/admin');
    const skip = skipped.length ? ` Pulados (já existiam): ${skipped.slice(0, 8).join(', ')}${skipped.length > 8 ? '…' : ''}.` : '';
    return { ok: `${created} convite(s) criado(s).${skip}` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/* ------------------------------------------------------------------ */
/* Cartão (Mercado Pago)                                               */
/* ------------------------------------------------------------------ */

export async function saveMercadoPagoAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { verifyAccessToken, clearMercadoPagoCache } = await import('@/lib/mercadopago');
  const { saveMercadoPagoToken } = await import('@/lib/mpToken');
  const token = String(form.get('token') ?? '').replace(/\s+/g, '');
  if (!token) return { error: 'Cole o Access Token.' };
  const check = await verifyAccessToken(token);
  if (!check.ok) return { error: check.error };
  try {
    await saveMercadoPagoToken(token, `${check.account}${check.live ? '' : ' (modo teste)'}`);
  } catch (e) {
    return { error: (e as Error).message };
  }
  clearMercadoPagoCache();
  revalidatePath('/admin');
  revalidatePath('/presentes');
  return {
    ok: check.live
      ? `Pronto! Cartão ligado na conta ${check.account}.`
      : `Token de TESTE salvo (${check.account}). Só funciona com cartões de teste; para valer, use o de produção (APP_USR-).`,
  };
}

export async function removeMercadoPagoAction(): Promise<ActionState> {
  await requireAdmin();
  const { clearMercadoPagoCache } = await import('@/lib/mercadopago');
  const { clearMercadoPagoToken } = await import('@/lib/mpToken');
  await clearMercadoPagoToken();
  clearMercadoPagoCache();
  revalidatePath('/admin');
  revalidatePath('/presentes');
  return { ok: 'Cartão desligado. O token foi apagado do site.' };
}
