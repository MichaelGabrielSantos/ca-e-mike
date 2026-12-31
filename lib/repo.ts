import { randomBytes } from 'node:crypto';
import { ensureSchema, sql } from './db';
import { scrapeProductPreview } from './og-scraper';
import { CARD_HOLD_MINUTES } from './mercadopago';
import { DEFAULT_MESSAGES, type MessageKind } from './messages';
import {
  HARD_MAX_COMPANIONS,
  PRICING,
  normalizeWhatsapp,
  sanitizeRsvp,
  summarizeGroup,
  validateRsvp,
  type GroupSummary,
  type RsvpPayload,
  type ValidationErrors,
} from './rsvp';

export interface Settings {
  defaultMaxCompanions: number;
  rsvpOpen: boolean;
  pixKey: string;
  pixReceiverName: string;
  pixCity: string;
  /** Endereço de entrega dos presentes comprados em loja (só é mostrado a quem reservou um produto). */
  deliveryAddress: string;
  /** Modelos de WhatsApp editados no painel ('' = usar o texto padrão) */
  messages: Record<MessageKind, string>;
}

export interface Invite {
  code: string;
  label: string;
  phone: string | null;
  maxCompanions: number;
  createdAt: string;
}

export interface InviteWithStatus extends Invite {
  responded: boolean;
  attending: boolean | null;
  confirmedAdults: number;
  confirmedChildren: number;
  rsvpName: string | null;
  rsvpUpdatedAt: string | null;
  giftsCount: number;
  inviteSentAt: string | null;
  reminderSentAt: string | null;
  giftsSentAt: string | null;
}

export interface Rsvp {
  id: number;
  inviteCode: string | null;
  inviteLabel: string | null;
  fullName: string;
  whatsapp: string;
  attending: boolean;
  extraAdults: number;
  children: number;
  companionNames: string[];
  message: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * quota   = cota de valor fixo via Pix/cartão, SEM limite (itens bem-humorados)
 * product = produto comprado na loja (1+ unidades, vários links de loja)
 * hybrid  = presente dividido em N cotas (ex.: cama R$ 1.000 em 10 cotas de R$ 100).
 *           Se tiver links de loja, também dá para comprar o item inteiro.
 *           Comprar inteiro é possível mesmo com cotas já dadas, mas encerra o item (some da lista
 *           e as cotas fecham). Completar todas as cotas também encerra o item.
 *           total_slots = nº de cotas, price_cents = valor de cada cota, target_cents = valor total.
 */
export type GiftKind = 'quota' | 'product' | 'hybrid';
export type ClaimMode = 'quota' | 'full';
export type PaymentMethod = 'pix' | 'card';

export interface StoreLink {
  label: string;
  url: string;
}

export interface GiftItemRecord {
  id: number;
  title: string;
  description: string | null;
  kind: GiftKind;
  priceCents: number;
  /** Valor total do presente (híbrido: total digitado; produto: valor aprox.; cota livre: 0) */
  totalValueCents: number;
  totalSlots: number;
  claimedSlots: number;
  availableSlots: number;
  productUrl: string | null;
  storeLinks: StoreLink[];
  /** Híbrido: ninguém marcou ainda que vai comprar o item inteiro. */
  fullAvailable: boolean;
  imageUrl: string | null;
  emoji: string | null;
  active: boolean;
  sortOrder: number;
}

/**
 * Reservas que ainda não foram confirmadas seguram o item até hold_until:
 * - comprar na loja (produto / item inteiro): HOLD_HOURS, até a pessoa tocar em "Já comprei";
 * - cota no cartão: CARD_HOLD_MINUTES, até o Mercado Pago confirmar o pagamento.
 * Cotas via Pix e Pix livre já nascem confirmados (o aviso vem depois do pagamento).
 */
export const HOLD_HOURS = 48;

export type ClaimStatus = 'confirmed' | 'pending' | 'expired';

function claimStatus(
  confirmedAt: string | Date | null,
  holdUntil: string | Date | null,
): { status: ClaimStatus; expiresAt: string | null } {
  if (confirmedAt) return { status: 'confirmed', expiresAt: null };
  if (!holdUntil) return { status: 'expired', expiresAt: null };
  const expires = new Date(holdUntil);
  return { status: expires.getTime() > Date.now() ? 'pending' : 'expired', expiresAt: expires.toISOString() };
}

export interface GiftClaimRecord {
  id: number;
  claimToken: string;
  giftId: number | null;
  giftTitle: string | null;
  /** symbolic_pix = valor livre ou recado · custom = presente que a pessoa encontrou fora da lista */
  giftKind: GiftKind | 'symbolic_pix' | 'custom';
  customTitle: string | null;
  customUrl: string | null;
  mode: ClaimMode | null;
  paymentMethod: PaymentMethod | null;
  paymentRef: string | null;
  status: ClaimStatus;
  expiresAt: string | null;
  inviteCode: string | null;
  inviteLabel: string | null;
  guestName: string;
  quantity: number;
  amountCents: number;
  note: string | null;
  createdAt: string;
}

interface RsvpRow {
  id: number;
  edit_token: string;
  invite_code: string | null;
  invite_label?: string | null;
  full_name: string;
  whatsapp: string;
  attending: boolean;
  extra_adults: number;
  children: number;
  companion_names: string[];
  message: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

const iso = (d: string | Date) => (d instanceof Date ? d.toISOString() : String(d));

function toRsvp(r: RsvpRow): Rsvp {
  return {
    id: r.id,
    inviteCode: r.invite_code,
    inviteLabel: r.invite_label ?? null,
    fullName: r.full_name,
    whatsapp: r.whatsapp,
    attending: r.attending,
    extraAdults: r.extra_adults,
    children: r.children,
    companionNames: Array.isArray(r.companion_names) ? r.companion_names : [],
    message: r.message,
    createdAt: iso(r.created_at),
    updatedAt: iso(r.updated_at),
  };
}

/* ------------------------------------------------------------------ */
/* Configurações e convites                                            */
/* ------------------------------------------------------------------ */

export async function getSettings(): Promise<Settings> {
  await ensureSchema();
  const rows = (await sql()`SELECT key, value FROM settings`) as { key: string; value: string }[];
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    defaultMaxCompanions: clampCompanions(Number(map.default_max_companions ?? 0)),
    rsvpOpen: (map.rsvp_open ?? '1') === '1',
    pixKey: String(map.pix_key ?? '').trim(),
    pixReceiverName: String(map.pix_receiver_name ?? 'Michael e Camila').trim() || 'Michael e Camila',
    pixCity: String(map.pix_city ?? 'Sao Paulo').trim() || 'Sao Paulo',
    deliveryAddress: String(map.delivery_address ?? '').trim(),
    messages: {
      invite: String(map.msg_invite ?? ''),
      reminder: String(map.msg_reminder ?? ''),
      gifts: String(map.msg_gifts ?? ''),
    },
  };
}

/** Texto efetivo de cada modelo (o editado, ou o padrão). */
export function effectiveMessages(s: Settings): Record<MessageKind, string> {
  return {
    invite: s.messages.invite.trim() || DEFAULT_MESSAGES.invite,
    reminder: s.messages.reminder.trim() || DEFAULT_MESSAGES.reminder,
    gifts: s.messages.gifts.trim() || DEFAULT_MESSAGES.gifts,
  };
}

export async function updateSettings(s: Partial<Settings>): Promise<void> {
  await ensureSchema();
  const q = sql();
  const upsert = async (key: string, value: string) => {
    await q`INSERT INTO settings (key, value) VALUES (${key}, ${value})
            ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
  };
  if (s.defaultMaxCompanions !== undefined) {
    await upsert('default_max_companions', String(clampCompanions(s.defaultMaxCompanions)));
  }
  if (s.rsvpOpen !== undefined) {
    await upsert('rsvp_open', s.rsvpOpen ? '1' : '0');
  }
  if (s.pixKey !== undefined) {
    await upsert('pix_key', s.pixKey.trim().slice(0, 140));
  }
  if (s.pixReceiverName !== undefined) {
    await upsert('pix_receiver_name', s.pixReceiverName.trim().slice(0, 40) || 'Michael e Camila');
  }
  if (s.pixCity !== undefined) {
    await upsert('pix_city', s.pixCity.trim().slice(0, 25) || 'Sao Paulo');
  }
  if (s.deliveryAddress !== undefined) {
    await upsert('delivery_address', s.deliveryAddress.replace(/\r\n/g, '\n').trim().slice(0, 500));
  }
  if (s.messages !== undefined) {
    for (const k of ['invite', 'reminder', 'gifts'] as const) {
      const v = (s.messages[k] ?? '').replace(/\r\n/g, '\n').trim().slice(0, 1500);
      // Igual ao padrão = salva vazio, para acompanhar melhorias futuras no texto padrão
      await upsert(`msg_${k}`, v === DEFAULT_MESSAGES[k] ? '' : v);
    }
  }
}

function clampCompanions(n: number): number {
  return Math.min(HARD_MAX_COMPANIONS, Math.max(0, Math.floor(Number.isFinite(n) ? n : 0)));
}

const INVITE_CODE_RE = /^[a-z0-9]{4,16}$/;

export function isInviteCodeFormat(code: unknown): code is string {
  return typeof code === 'string' && INVITE_CODE_RE.test(code);
}

export async function getInvite(code: string): Promise<Invite | null> {
  if (!isInviteCodeFormat(code)) return null;
  await ensureSchema();
  const rows = (await sql()`SELECT code, label, phone, max_companions, created_at FROM invites WHERE code = ${code}`) as {
    code: string;
    label: string;
    phone: string | null;
    max_companions: number;
    created_at: string | Date;
  }[];
  const r = rows[0];
  return r
    ? {
        code: r.code,
        label: r.label,
        phone: r.phone ?? null,
        maxCompanions: r.max_companions,
        createdAt: iso(r.created_at),
      }
    : null;
}

export async function listInvites(): Promise<InviteWithStatus[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT
      i.code,
      i.label,
      i.phone,
      i.max_companions,
      i.created_at,
      r.attending,
      r.full_name AS rsvp_name,
      r.extra_adults,
      r.children,
      r.updated_at AS rsvp_updated_at,
      i.invite_sent_at,
      i.reminder_sent_at,
      i.gifts_sent_at,
      (SELECT count(*)::int FROM gift_claims gc WHERE gc.invite_code = i.code
         AND (gc.confirmed_at IS NOT NULL OR gc.hold_until > now())) AS gifts_count
    FROM invites i
    LEFT JOIN LATERAL (
      SELECT attending, full_name, extra_adults, children, updated_at
      FROM rsvps
      WHERE invite_code = i.code
      ORDER BY updated_at DESC
      LIMIT 1
    ) r ON true
    ORDER BY i.created_at DESC
  `) as {
    code: string;
    label: string;
    phone: string | null;
    max_companions: number;
    created_at: string | Date;
    attending: boolean | null;
    rsvp_name: string | null;
    extra_adults: number | null;
    children: number | null;
    rsvp_updated_at: string | Date | null;
    invite_sent_at: string | Date | null;
    reminder_sent_at: string | Date | null;
    gifts_sent_at: string | Date | null;
    gifts_count: number;
  }[];

  return rows.map((r) => {
    const responded = r.attending !== null && r.attending !== undefined;
    const confirmedAdults = responded && r.attending ? 1 + (r.extra_adults ?? 0) : 0;
    const confirmedChildren = responded && r.attending ? (r.children ?? 0) : 0;
    return {
      code: r.code,
      label: r.label,
      phone: r.phone ?? null,
      maxCompanions: r.max_companions,
      createdAt: iso(r.created_at),
      responded,
      attending: responded ? Boolean(r.attending) : null,
      confirmedAdults,
      confirmedChildren,
      rsvpName: r.rsvp_name ?? null,
      rsvpUpdatedAt: r.rsvp_updated_at ? iso(r.rsvp_updated_at) : null,
      giftsCount: Number(r.gifts_count ?? 0),
      inviteSentAt: r.invite_sent_at ? iso(r.invite_sent_at) : null,
      reminderSentAt: r.reminder_sent_at ? iso(r.reminder_sent_at) : null,
      giftsSentAt: r.gifts_sent_at ? iso(r.gifts_sent_at) : null,
    };
  });
}

/** Marca (ou desmarca) que uma mensagem foi enviada pelo WhatsApp para esse convite. */
export async function setInviteSent(code: string, kind: MessageKind, sent: boolean): Promise<void> {
  if (!isInviteCodeFormat(code)) return;
  await ensureSchema();
  if (kind === 'invite') {
    await sql()`UPDATE invites SET invite_sent_at = CASE WHEN ${sent} THEN now() ELSE NULL END WHERE code = ${code}`;
  } else if (kind === 'reminder') {
    await sql()`UPDATE invites SET reminder_sent_at = CASE WHEN ${sent} THEN now() ELSE NULL END WHERE code = ${code}`;
  } else {
    await sql()`UPDATE invites SET gifts_sent_at = CASE WHEN ${sent} THEN now() ELSE NULL END WHERE code = ${code}`;
  }
}

export async function updateInvitePhone(code: string, rawPhone: string): Promise<void> {
  if (!isInviteCodeFormat(code)) throw new Error('Código de convite inválido.');
  await ensureSchema();
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length > 0 && digits.length < 10) throw new Error('WhatsApp incompleto: use DDD + número.');
  const phone = digits.length >= 10 ? normalizeWhatsapp(rawPhone) : null;
  await sql()`UPDATE invites SET phone = ${phone} WHERE code = ${code}`;
}

/**
 * Cadastro em lote: uma linha por convite, "Nome, telefone" (o telefone é opcional;
 * aceita vírgula, ponto e vírgula, tab ou traço antes do número).
 */
export function parseBulkInvites(text: string): { label: string; phone: string }[] {
  const out: { label: string; phone: string }[] = [];
  for (const rawLine of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const m = line.match(/^(.*?)[\s,;\t–-]*((?:\+?55)?[\s(]*\d{2}[\s)]*9?\s*\d{4}[\s.-]?\d{4})\s*$/);
    const label = (m ? m[1] : line).replace(/[,;\t–-]+\s*$/, '').trim();
    const phone = m ? m[2] : '';
    if (label.length >= 2) out.push({ label: label.slice(0, 80), phone });
    if (out.length >= 200) break;
  }
  return out;
}

export async function createInvitesBulk(text: string, maxCompanions: number): Promise<{ created: number; skipped: string[] }> {
  const items = parseBulkInvites(text);
  if (items.length === 0) throw new Error('Cole pelo menos uma linha com o nome (e, se quiser, o WhatsApp).');
  await ensureSchema();
  const existing = (await sql()`SELECT lower(label) AS l FROM invites`) as { l: string }[];
  const seen = new Set(existing.map((r) => r.l));
  let created = 0;
  const skipped: string[] = [];
  for (const it of items) {
    const key = it.label.toLowerCase();
    if (seen.has(key)) {
      skipped.push(it.label);
      continue;
    }
    seen.add(key);
    await createInvite(it.label, maxCompanions, it.phone);
    created++;
  }
  return { created, skipped };
}

/** Alfabeto sem caracteres ambíguos (0/o, 1/l/i). */
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function newInviteCode(len = 7): string {
  const bytes = randomBytes(len);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export async function createInvite(label: string, maxCompanions: number, rawPhone?: string): Promise<Invite> {
  await ensureSchema();
  const cleanLabel = label.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (cleanLabel.length < 2) throw new Error('Informe o nome do convidado ou família.');
  const max = clampCompanions(maxCompanions);
  const phone = rawPhone && rawPhone.replace(/\D/g, '').length >= 10 ? normalizeWhatsapp(rawPhone) : null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newInviteCode();
    const rows = (await sql()`
      INSERT INTO invites (code, label, phone, max_companions)
      VALUES (${code}, ${cleanLabel}, ${phone}, ${max})
      ON CONFLICT (code) DO NOTHING
      RETURNING code, created_at
    `) as { code: string; created_at: string | Date }[];
    if (rows[0]) {
      return { code, label: cleanLabel, phone, maxCompanions: max, createdAt: iso(rows[0].created_at) };
    }
  }
  throw new Error('Não foi possível gerar um código. Tente de novo.');
}

export async function updateInviteLabel(code: string, label: string): Promise<void> {
  if (!isInviteCodeFormat(code)) throw new Error('Código de convite inválido.');
  await ensureSchema();
  const cleanLabel = label.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (cleanLabel.length < 2) throw new Error('Informe o nome do convidado ou família.');
  await sql()`UPDATE invites SET label = ${cleanLabel} WHERE code = ${code}`;
}

export async function updateInviteMaxCompanions(code: string, maxCompanions: number): Promise<void> {
  if (!isInviteCodeFormat(code)) return;
  await ensureSchema();
  const max = clampCompanions(maxCompanions);
  await sql()`UPDATE invites SET max_companions = ${max} WHERE code = ${code}`;
}

export async function deleteInvite(code: string): Promise<void> {
  if (!isInviteCodeFormat(code)) return;
  await ensureSchema();
  await sql()`DELETE FROM invites WHERE code = ${code}`;
}

/* ------------------------------------------------------------------ */
/* RSVP (público)                                                      */
/* ------------------------------------------------------------------ */

export type SaveResult =
  | { ok: true; editToken: string; updated: boolean; attending: boolean; summary: GroupSummary }
  | { ok: false; status: number; error: string; fields?: ValidationErrors };

function newEditToken(): string {
  return randomBytes(24).toString('base64url');
}

async function findByToken(token: string): Promise<RsvpRow | null> {
  if (typeof token !== 'string' || token.length < 20 || token.length > 64) return null;
  const rows = (await sql()`SELECT * FROM rsvps WHERE edit_token = ${token}`) as RsvpRow[];
  return rows[0] ?? null;
}

export async function saveRsvp(payload: RsvpPayload): Promise<SaveResult> {
  await ensureSchema();
  const settings = await getSettings();
  if (!settings.rsvpOpen) {
    return { ok: false, status: 403, error: 'As confirmações estão encerradas.' };
  }

  const whatsapp = normalizeWhatsapp(payload.whatsapp);
  const byToken = payload.editToken ? await findByToken(payload.editToken) : null;

  const requestedInvite = isInviteCodeFormat(payload.inviteCode) ? await getInvite(payload.inviteCode) : null;
  const inviteCode = requestedInvite?.code ?? byToken?.invite_code ?? null;
  const invite = requestedInvite ?? (inviteCode ? await getInvite(inviteCode) : null);

  // Busca registro anterior pelo token, pelo código do convite ou (se sem convite) pelo mesmo WhatsApp
  let targetRow = byToken;
  if (!targetRow && inviteCode) {
    const byInvite = (await sql()`SELECT * FROM rsvps WHERE invite_code = ${inviteCode} ORDER BY updated_at DESC LIMIT 1`) as RsvpRow[];
    if (byInvite[0]) targetRow = byInvite[0];
  }
  if (!targetRow && !inviteCode && whatsapp) {
    const byPhone = (await sql()`SELECT * FROM rsvps WHERE whatsapp = ${whatsapp} AND invite_code IS NULL ORDER BY updated_at DESC LIMIT 1`) as RsvpRow[];
    if (byPhone[0]) targetRow = byPhone[0];
  }

  const maxCompanions = invite ? invite.maxCompanions : settings.defaultMaxCompanions;

  const fields = validateRsvp(payload, maxCompanions);
  if (Object.keys(fields).length > 0) {
    return { ok: false, status: 422, error: 'Confere os campos destacados, por favor.', fields };
  }

  const c = sanitizeRsvp(payload);
  const names = JSON.stringify(c.companionNames);
  const summary = summarizeGroup(c.attending, c.extraAdults, c.children);

  if (targetRow) {
    const token = byToken ? targetRow.edit_token : newEditToken();
    await sql()`
      UPDATE rsvps SET
        edit_token = ${token}, invite_code = ${inviteCode}, full_name = ${c.fullName},
        whatsapp = ${c.whatsapp}, attending = ${c.attending}, extra_adults = ${c.extraAdults},
        children = ${c.children}, companion_names = ${names}::jsonb, message = ${c.message},
        consent_at = now(), updated_at = now()
      WHERE id = ${targetRow.id}
    `;
    return { ok: true, editToken: token, updated: true, attending: c.attending, summary };
  }

  const token = newEditToken();
  try {
    await sql()`
      INSERT INTO rsvps (edit_token, invite_code, full_name, whatsapp, attending, extra_adults,
                         children, companion_names, message, consent_at)
      VALUES (${token}, ${inviteCode}, ${c.fullName}, ${c.whatsapp}, ${c.attending}, ${c.extraAdults},
              ${c.children}, ${names}::jsonb, ${c.message}, now())
    `;
  } catch (err) {
    if ((err as { code?: string }).code === '23505') return saveRsvp({ ...payload, editToken: undefined });
    throw err;
  }
  return { ok: true, editToken: token, updated: false, attending: c.attending, summary };
}

/** Dados da própria confirmação (para pré-preencher a edição ou pelo código de convite). */
export async function getOwnRsvp(token: string, inviteCode?: string) {
  await ensureSchema();
  let row = token ? await findByToken(token) : null;
  if (!row && inviteCode && isInviteCodeFormat(inviteCode)) {
    const rows = (await sql()`SELECT * FROM rsvps WHERE invite_code = ${inviteCode} ORDER BY updated_at DESC LIMIT 1`) as RsvpRow[];
    row = rows[0] ?? null;
  }
  if (!row) return null;
  return {
    fullName: row.full_name,
    whatsapp: row.whatsapp.startsWith('55') ? row.whatsapp.slice(2) : row.whatsapp,
    attending: row.attending,
    extraAdults: row.extra_adults,
    children: row.children,
    companionNames: Array.isArray(row.companion_names) ? row.companion_names : [],
    message: row.message ?? '',
    inviteCode: row.invite_code,
  };
}

/* ------------------------------------------------------------------ */
/* Lista de Presentes (cotas, produtos de loja, Pix livre e recados)   */
/* ------------------------------------------------------------------ */
/*
 * Reserva "ativa" (conta para esgotar o item), usada em todas as consultas:
 *   c.confirmed_at IS NOT NULL OR c.hold_until > now()
 */

interface GiftRow {
  id: number;
  title: string;
  description: string | null;
  kind: string;
  price_cents: number;
  total_slots: number;
  target_cents: number | null;
  claimed_slots: number;
  full_claims?: number;
  product_url: string | null;
  store_links: unknown;
  image_url: string | null;
  emoji: string | null;
  active: boolean;
  sort_order: number;
}

function parseKind(k: string): GiftKind {
  return k === 'product' || k === 'hybrid' ? k : 'quota';
}

const MAX_STORE_LINKS = 6;

/** Nome amigável da loja a partir do domínio (ex.: www.magazineluiza.com.br → Magazineluiza). */
function storeLabelFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    const base = host.split('.')[0] ?? host;
    return base.charAt(0).toUpperCase() + base.slice(1);
  } catch {
    return 'Loja';
  }
}

/** Valida e limpa a lista de links de loja (só http/https, sem repetidos, até 6). */
export function sanitizeStoreLinks(raw: unknown): StoreLink[] {
  if (!Array.isArray(raw)) return [];
  const out: StoreLink[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const url = String((item as StoreLink)?.url ?? '').trim();
    if (!/^https?:\/\/[^\s]+$/i.test(url) || url.length > 1000 || seen.has(url)) continue;
    seen.add(url);
    const label = String((item as StoreLink)?.label ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    out.push({ label: label || storeLabelFromUrl(url), url });
    if (out.length >= MAX_STORE_LINKS) break;
  }
  return out;
}

function toGiftItem(r: GiftRow, hideQuotaClaims = false): GiftItemRecord & { fullTaken: boolean } {
  const kind = parseKind(r.kind);
  const total = Math.max(1, Number(r.total_slots) || 1);
  const rawClaimed = Math.max(0, Number(r.claimed_slots) || 0);
  const claimed = hideQuotaClaims && kind === 'quota' ? 0 : rawClaimed;
  const available = kind === 'quota' ? 99 : Math.max(0, total - rawClaimed);
  const priceCents = Math.max(0, Number(r.price_cents) || 0);
  let storeLinks = sanitizeStoreLinks(r.store_links);
  if (storeLinks.length === 0 && r.product_url) storeLinks = sanitizeStoreLinks([{ label: '', url: r.product_url }]);
  const fullTaken = kind === 'hybrid' && (Number(r.full_claims) || 0) > 0;

  return {
    id: r.id,
    title: r.title,
    description: r.description,
    kind,
    priceCents,
    totalValueCents:
      kind === 'hybrid' ? Number(r.target_cents) || priceCents * total : kind === 'product' ? priceCents : 0,
    totalSlots: total,
    claimedSlots: claimed,
    availableSlots: available,
    productUrl: storeLinks[0]?.url ?? r.product_url,
    storeLinks,
    fullAvailable: kind === 'hybrid' && storeLinks.length > 0 && !fullTaken,
    fullTaken,
    imageUrl: r.image_url ?? null,
    emoji: r.emoji,
    active: Boolean(r.active),
    sortOrder: Number(r.sort_order) || 0,
  };
}

/** Item já esgotado: produto sem unidades, ou presente em cotas comprado inteiro / com cotas completas. */
function isExhausted(g: GiftItemRecord & { fullTaken: boolean }): boolean {
  if (g.kind === 'product') return g.availableSlots <= 0;
  if (g.kind === 'hybrid') return g.fullTaken || g.availableSlots <= 0;
  return false;
}

async function selectGifts(onlyActive: boolean): Promise<GiftRow[]> {
  return (await sql()`
    SELECT
      g.id, g.title, g.description, g.kind, g.price_cents, g.total_slots, g.target_cents,
      g.product_url, g.store_links, g.emoji, g.active, g.sort_order,
      -- Foto enviada pelo painel fica no banco em base64: a lista leva só um link curto
      -- (com versão), e cada imagem é baixada à parte, com cache, quando o card aparece.
      CASE WHEN g.image_url LIKE 'data:%'
        THEN '/api/gifts/image/' || g.id || '?v=' || left(md5(g.image_url), 12)
        ELSE g.image_url END AS image_url,
      COALESCE((SELECT SUM(c.quantity)::int FROM gift_claims c WHERE c.gift_id = g.id AND c.mode IS DISTINCT FROM 'full'
        AND (c.confirmed_at IS NOT NULL OR c.hold_until > now())), 0) AS claimed_slots,
      (SELECT count(*)::int FROM gift_claims c WHERE c.gift_id = g.id AND c.mode = 'full'
        AND (c.confirmed_at IS NOT NULL OR c.hold_until > now())) AS full_claims
    FROM gifts g
    WHERE (${onlyActive} = false OR g.active = true)
    ORDER BY g.sort_order ASC, g.id ASC
  `) as GiftRow[];
}

/** Lista pública: só itens ativos que ainda podem ser escolhidos (os esgotados somem). */
export async function listPublicGifts(): Promise<GiftItemRecord[]> {
  await ensureSchema();
  const rows = await selectGifts(true);
  return rows
    .map((r) => toGiftItem(r, true))
    .filter((g) => !isExhausted(g))
    .map(({ fullTaken: _ft, ...g }) => g);
}

export type AdminGiftItem = GiftItemRecord & { fullTaken: boolean; exhausted: boolean };

export async function listAllGiftsAdmin(): Promise<AdminGiftItem[]> {
  await ensureSchema();
  const rows = await selectGifts(false);
  return rows.map((r) => {
    const g = toGiftItem(r, false);
    return { ...g, exhausted: isExhausted(g) };
  });
}

/**
 * Dados de um presente vindos do painel.
 * - quota:   quotaReais = valor de cada cota (sem limite de cotas)
 * - hybrid:  totalReais = valor total, quotaCount = em quantas cotas dividir; links de loja opcionais
 *            (com links, também dá para comprar o item inteiro)
 * - product: links obrigatórios, units = unidades desejadas, totalReais = valor aproximado (opcional)
 */
export interface GiftInput {
  title: string;
  description?: string;
  kind: GiftKind;
  totalReais?: number;
  quotaCount?: number;
  quotaReais?: number;
  units?: number;
  storeLinks?: StoreLink[];
  /** undefined = manter a foto atual (edição) · '' = sem foto · texto = URL ou data:image */
  imageUrl?: string;
  emoji?: string;
}

const toCents = (reais: unknown) => Math.max(0, Math.round((Number(reais) || 0) * 100));

function giftFields(input: GiftInput) {
  const kind = parseKind(input.kind);
  const storeLinks = kind === 'quota' ? [] : sanitizeStoreLinks(input.storeLinks);

  if (kind === 'quota') {
    const quota = toCents(input.quotaReais);
    if (quota < 100) throw new Error('Informe o valor de cada cota (ex.: 50).');
    if (quota > 5_000_000) throw new Error('Valor da cota alto demais.');
    return { kind, priceCents: quota, totalSlots: 1, targetCents: null as number | null, storeLinks };
  }

  if (kind === 'product') {
    if (storeLinks.length === 0) throw new Error('Adicione pelo menos um link de loja (começando com https://).');
    const units = Math.min(50, Math.max(1, Math.floor(Number(input.units) || 1)));
    return { kind, priceCents: toCents(input.totalReais), totalSlots: units, targetCents: null, storeLinks };
  }

  const total = toCents(input.totalReais);
  const count = Math.floor(Number(input.quotaCount) || 0);
  if (total < 100) throw new Error('Informe o valor total do presente (ex.: 1000).');
  if (total > 50_000_000) throw new Error('Valor total alto demais.');
  if (!(count >= 1 && count <= 200)) throw new Error('Informe em quantas cotas dividir (de 1 a 200).');
  const price = Math.ceil(total / count);
  if (price < 100) throw new Error('Cada cota precisa ser de pelo menos R$ 1. Diminua o número de cotas.');
  return { kind, priceCents: price, totalSlots: count, targetCents: total, storeLinks };
}

const GIFT_IMAGE_PATH = '/api/gifts/image/';

function sanitizeImageInput(raw?: string): string | null {
  const s = (raw ?? '').trim();
  if (!s || s.startsWith(GIFT_IMAGE_PATH)) return null;
  if (/^data:image\/(webp|jpeg|jpg|png|gif);base64,/i.test(s)) {
    if (s.length > 700_000) throw new Error('A imagem enviada é muito grande. Tente uma imagem menor.');
    return s;
  }
  if (/^https?:\/\//i.test(s) || s.startsWith('/')) {
    return s.slice(0, 1000);
  }
  return null;
}

/** Foto guardada no banco (data URL), decodificada para servir como arquivo. */
export async function getGiftImage(id: number): Promise<{ type: string; data: Buffer } | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  await ensureSchema();
  const rows = (await sql()`SELECT image_url FROM gifts WHERE id = ${id}`) as { image_url: string | null }[];
  const m = rows[0]?.image_url?.match(/^data:(image\/(?:webp|jpeg|jpg|png|gif));base64,(.+)$/i);
  if (!m) return null;
  return { type: m[1].toLowerCase().replace('jpg', 'jpeg'), data: Buffer.from(m[2], 'base64') };
}

function cleanTitle(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 120);
}

export async function createGift(input: GiftInput): Promise<GiftItemRecord> {
  await ensureSchema();
  const f = giftFields(input);
  const description = input.description?.trim().slice(0, 300) || null;
  const productUrl = f.storeLinks[0]?.url ?? null;

  let imageUrl = sanitizeImageInput(input.imageUrl);
  let autoTitle: string | null = null;

  // Sem foto manual: tenta extrair foto/título da página da primeira loja
  if (productUrl && (!imageUrl || cleanTitle(input.title).length < 3)) {
    const scraped = await scrapeProductPreview(productUrl);
    if (!imageUrl && scraped.imageUrl) imageUrl = scraped.imageUrl.slice(0, 1000);
    if (scraped.title) autoTitle = scraped.title;
  }

  const finalTitle = cleanTitle(input.title) || cleanTitle(autoTitle ?? '');
  if (finalTitle.length < 3) throw new Error('Informe um título para o presente.');

  const emoji = input.emoji?.trim().slice(0, 8) || (f.kind === 'quota' ? '✨' : '🎁');

  const rows = (await sql()`
    INSERT INTO gifts (title, description, kind, price_cents, total_slots, target_cents, product_url, store_links, image_url, emoji, sort_order)
    VALUES (${finalTitle}, ${description}, ${f.kind}, ${f.priceCents}, ${f.totalSlots}, ${f.targetCents}, ${productUrl},
            ${JSON.stringify(f.storeLinks)}::jsonb, ${imageUrl}, ${emoji},
            (SELECT COALESCE(MAX(sort_order), 0) + 10 FROM gifts))
    RETURNING *, 0 AS claimed_slots
  `) as GiftRow[];
  return toGiftItem(rows[0]);
}

/**
 * Edita um presente. Se já houver contribuições/reservas ativas, o tipo e o valor de cada cota
 * ficam travados (para as contas baterem) e o número de cotas/unidades não pode ficar abaixo do já usado.
 */
export async function updateGift(id: number, input: GiftInput): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) throw new Error('Presente inválido.');
  await ensureSchema();
  const rows = (await sql()`
    SELECT g.kind, g.price_cents, g.image_url,
      COALESCE((SELECT SUM(c.quantity)::int FROM gift_claims c WHERE c.gift_id = g.id AND c.mode IS DISTINCT FROM 'full'
        AND (c.confirmed_at IS NOT NULL OR c.hold_until > now())), 0) AS used,
      (SELECT count(*)::int FROM gift_claims c WHERE c.gift_id = g.id
        AND (c.confirmed_at IS NOT NULL OR c.hold_until > now())) AS active_claims
    FROM gifts g WHERE g.id = ${id}
  `) as { kind: string; price_cents: number; image_url: string | null; used: number; active_claims: number }[];
  const cur = rows[0];
  if (!cur) throw new Error('Presente não encontrado.');

  const f = giftFields(input);
  const curKind = parseKind(cur.kind);
  const brl = (c: number) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  if (cur.active_claims > 0) {
    if (f.kind !== curKind) {
      throw new Error('Esse presente já recebeu contribuições ou reservas, então o tipo não pode mudar. Se precisar, crie outro presente.');
    }
    if (f.kind !== 'product' && f.priceCents !== cur.price_cents) {
      throw new Error(
        `Já existem cotas registradas de ${brl(cur.price_cents)}. Para as contas baterem, o valor de cada cota fica fixo: mude só o número de cotas (ou crie outro presente).`,
      );
    }
    if (f.kind !== 'quota' && f.totalSlots < cur.used) {
      throw new Error(`Já foram usadas ${cur.used} ${f.kind === 'product' ? 'unidade(s)' : 'cota(s)'}: o mínimo agora é ${cur.used}.`);
    }
  }

  const title = cleanTitle(input.title);
  if (title.length < 3) throw new Error('Informe um título para o presente.');
  const description = input.description?.trim().slice(0, 300) || null;
  const productUrl = f.storeLinks[0]?.url ?? null;

  // O link interno (/api/gifts/image/…) é só a forma de exibir a foto já guardada: mantém.
  const keepImage = input.imageUrl === undefined || input.imageUrl.trim().startsWith(GIFT_IMAGE_PATH);
  let imageUrl = keepImage ? cur.image_url : sanitizeImageInput(input.imageUrl);
  if (!imageUrl && input.imageUrl === undefined && productUrl) {
    const scraped = await scrapeProductPreview(productUrl);
    if (scraped.imageUrl) imageUrl = scraped.imageUrl.slice(0, 1000);
  }
  const emoji = input.emoji?.trim().slice(0, 8) || (f.kind === 'quota' ? '✨' : '🎁');

  await sql()`
    UPDATE gifts SET
      title = ${title}, description = ${description}, kind = ${f.kind},
      price_cents = ${f.priceCents}, total_slots = ${f.totalSlots}, target_cents = ${f.targetCents},
      product_url = ${productUrl}, store_links = ${JSON.stringify(f.storeLinks)}::jsonb,
      image_url = ${imageUrl}, emoji = ${emoji}
    WHERE id = ${id}
  `;
}

/** Troca a lista de links de loja de um presente já cadastrado. */
export async function updateGiftStoreLinks(id: number, links: StoreLink[]): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  const clean = sanitizeStoreLinks(links);
  const rows = (await sql()`SELECT kind FROM gifts WHERE id = ${id}`) as { kind: string }[];
  if (!rows[0]) throw new Error('Presente não encontrado.');
  if (parseKind(rows[0].kind) === 'product' && clean.length === 0) {
    throw new Error('Deixe pelo menos um link de loja.');
  }
  await sql()`
    UPDATE gifts SET store_links = ${JSON.stringify(clean)}::jsonb, product_url = ${clean[0]?.url ?? null}
    WHERE id = ${id}
  `;
}

/** Sobe (-1) ou desce (+1) um presente na ordem da lista. Renumera tudo de 10 em 10. */
export async function moveGift(id: number, direction: -1 | 1): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  const rows = (await sql()`SELECT id FROM gifts ORDER BY sort_order ASC, id ASC`) as { id: number }[];
  const ids = rows.map((r) => r.id);
  const i = ids.indexOf(id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  const q = sql();
  await q.transaction(ids.map((gid, idx) => q`UPDATE gifts SET sort_order = ${(idx + 1) * 10} WHERE id = ${gid}`));
}

export async function deleteGift(id: number): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  await sql()`DELETE FROM gifts WHERE id = ${id}`;
}

export async function toggleGiftActive(id: number, active: boolean): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  await sql()`UPDATE gifts SET active = ${active} WHERE id = ${id}`;
}

/** Resolve a identidade do convidado a partir do convite, do RSVP ou do nome informado. */
export async function resolveGuestIdentity(opts: {
  inviteCode?: string;
  editToken?: string;
  fallbackName?: string;
}): Promise<{ inviteCode: string | null; guestName: string } | null> {
  await ensureSchema();
  const customName = opts.fallbackName?.trim().replace(/\s+/g, ' ').slice(0, 100);

  if (opts.inviteCode && isInviteCodeFormat(opts.inviteCode.toLowerCase())) {
    const inv = await getInvite(opts.inviteCode.toLowerCase());
    if (inv) {
      return { inviteCode: inv.code, guestName: customName && customName.length >= 2 ? customName : inv.label };
    }
  }
  if (opts.editToken) {
    const rsvp = await findByToken(opts.editToken);
    if (rsvp) {
      return { inviteCode: rsvp.invite_code, guestName: customName && customName.length >= 2 ? customName : rsvp.full_name };
    }
  }
  if (customName && customName.length >= 2) {
    return { inviteCode: null, guestName: customName };
  }
  return null;
}

/** Limite de cotas por registro (o seletor da tela usa o mesmo valor). */
export const MAX_QUOTA_QTY = 20;
/** Valor mínimo para pagar no cartão (Pix livre) */
export const MIN_CARD_CENTS = 500;

export type ClaimGiftResult =
  | {
      ok: true;
      claimToken: string;
      giftId: number | null;
      giftTitle: string;
      quantity: number;
      amountCents: number;
      paymentMethod: PaymentMethod | null;
      /** Reservou algo para comprar na loja: a tela mostra o endereço de entrega. */
      needsAddress: boolean;
      /** Reserva pendente (loja ou cartão): até quando vale */
      expiresAt: string | null;
    }
  | { ok: false; status: number; error: string };

export async function claimGift(params: {
  giftId: number | null; // null = Pix livre (ou só recado, com valor 0)
  quantity?: number;
  /** Só para presentes em cotas com loja: ajudar com cotas ou comprar o item inteiro */
  mode?: ClaimMode;
  /** Cotas e Pix livre: 'pix' (padrão) ou 'card' (Mercado Pago) */
  payment?: PaymentMethod;
  symbolicAmountReais?: number;
  /** Presente que a pessoa encontrou por conta própria (fora da lista) */
  custom?: { title?: string; url?: string };
  note?: string;
  inviteCode?: string;
  editToken?: string;
  guestName?: string;
}): Promise<ClaimGiftResult> {
  await ensureSchema();
  const identity = await resolveGuestIdentity({
    inviteCode: params.inviteCode,
    editToken: params.editToken,
    fallbackName: params.guestName,
  });

  if (!identity) {
    return {
      ok: false,
      status: 422,
      error: 'Escreve seu nome rapidinho para a gente saber de quem veio 🙂',
    };
  }

  const note = params.note ? params.note.trim().slice(0, 500) || null : null;
  const claimToken = newEditToken();
  const wantsCard = params.payment === 'card';

  // Caso 0: presente por conta própria. Só registra (sem reserva nem pagamento) e mostra o endereço.
  if (params.giftId === null && params.custom) {
    const title = String(params.custom.title ?? '').trim().replace(/\s+/g, ' ').slice(0, 120);
    if (title.length < 2) return { ok: false, status: 422, error: 'Conta pra gente qual é o presente 🙂' };
    const rawUrl = String(params.custom.url ?? '').trim();
    if (rawUrl && !/^https?:\/\/[^\s]+$/i.test(rawUrl)) {
      return { ok: false, status: 422, error: 'O link precisa começar com http:// ou https:// (ou deixe em branco).' };
    }
    const url = rawUrl ? rawUrl.slice(0, 1000) : null;
    await sql()`
      INSERT INTO gift_claims (claim_token, gift_id, invite_code, guest_name, quantity, amount_cents, note, mode,
                               custom_title, custom_url, confirmed_at)
      VALUES (${claimToken}, NULL, ${identity.inviteCode}, ${identity.guestName}, 1, 0, ${note}, 'custom',
              ${title}, ${url}, now())
    `;
    return {
      ok: true,
      claimToken,
      giftId: null,
      giftTitle: title,
      quantity: 1,
      amountCents: 0,
      paymentMethod: null,
      needsAddress: true,
      expiresAt: null,
    };
  }

  // Caso 1: Pix livre (valor escolhido pela pessoa) ou só um recado (valor 0)
  if (params.giftId === null) {
    const cents = Math.min(5_000_000, Math.max(0, Math.round((Number(params.symbolicAmountReais) || 0) * 100)));
    if (cents === 0 && !note) {
      return { ok: false, status: 422, error: 'Escreva um recadinho ou informe um valor 🙂' };
    }
    if (cents > 0 && cents < 100) {
      return { ok: false, status: 422, error: 'O valor mínimo é R$ 1.' };
    }
    if (wantsCard && cents < MIN_CARD_CENTS) {
      return { ok: false, status: 422, error: 'No cartão, o valor mínimo é R$ 5.' };
    }
    const payment: PaymentMethod | null = cents === 0 ? null : wantsCard ? 'card' : 'pix';
    const pending = payment === 'card';
    const rows = (await sql()`
      INSERT INTO gift_claims (claim_token, gift_id, invite_code, guest_name, quantity, amount_cents, note,
                               payment_method, confirmed_at, hold_until)
      VALUES (${claimToken}, NULL, ${identity.inviteCode}, ${identity.guestName}, 1, ${cents}, ${note}, ${payment},
              CASE WHEN ${pending} THEN NULL ELSE now() END,
              CASE WHEN ${pending} THEN now() + make_interval(mins => ${CARD_HOLD_MINUTES}) ELSE NULL END)
      RETURNING hold_until
    `) as { hold_until: string | Date | null }[];
    return {
      ok: true,
      claimToken,
      giftId: null,
      giftTitle: cents === 0 ? 'Recado' : 'Presente em dinheiro',
      quantity: 1,
      amountCents: cents,
      paymentMethod: payment,
      needsAddress: false,
      expiresAt: rows[0]?.hold_until ? iso(rows[0].hold_until) : null,
    };
  }

  // Caso 2: cota(s) ou reserva de produto
  const giftId = Number(params.giftId);
  if (!Number.isInteger(giftId) || giftId <= 0) {
    return { ok: false, status: 400, error: 'Presente inválido.' };
  }

  const giftRows = (await sql()`
    SELECT kind, active, price_cents, total_slots, title, store_links, product_url FROM gifts WHERE id = ${giftId}
  `) as {
    kind: string;
    active: boolean;
    price_cents: number;
    total_slots: number;
    title: string;
    store_links: unknown;
    product_url: string | null;
  }[];
  const gift = giftRows[0];
  if (!gift || !gift.active) {
    return { ok: false, status: 404, error: 'Esse presente não está mais disponível na lista.' };
  }
  const kind = parseKind(gift.kind);
  const unitCents = Math.max(0, Number(gift.price_cents) || 0);
  const hasStore = sanitizeStoreLinks(gift.store_links).length > 0 || Boolean(gift.product_url);

  // Regras por tipo:
  // - quota: sem limite, até 20 cotas por registro
  // - product: 1 unidade por reserva, até acabar as unidades
  // - hybrid 'quota': cotas até completar o total, enquanto ninguém comprou inteiro
  // - hybrid 'full' (só se tiver loja): uma única pessoa compra o item inteiro, enquanto as cotas
  //   não completaram; depois disso o item está encerrado (nem cota, nem outra compra)
  const mode: ClaimMode | null = kind === 'hybrid' ? (params.mode === 'full' ? 'full' : 'quota') : null;
  if (mode === 'full' && !hasStore) {
    return { ok: false, status: 400, error: 'Esse presente é só por cotas.' };
  }
  const askedQty = Math.min(MAX_QUOTA_QTY, Math.max(1, Math.floor(Number(params.quantity) || 1)));
  const qty = kind === 'product' || mode === 'full' ? 1 : askedQty;
  const amountCents = kind === 'product' ? unitCents : mode === 'full' ? 0 : unitCents * qty;
  const needsAddress = kind === 'product' || mode === 'full';
  const payment: PaymentMethod | null = needsAddress ? null : wantsCard ? 'card' : 'pix';
  const pending = needsAddress || payment === 'card';
  const holdMinutes = needsAddress ? HOLD_HOURS * 60 : payment === 'card' ? CARD_HOLD_MINUTES : 0;
  const rule = kind === 'quota' ? 'free' : mode === 'full' ? 'single' : 'fits';

  if (payment === 'card' && amountCents < 100) {
    return { ok: false, status: 422, error: 'Valor inválido para cartão.' };
  }

  const insertClaim = (q: ReturnType<typeof sql>) => q`
    INSERT INTO gift_claims (claim_token, gift_id, invite_code, guest_name, quantity, amount_cents, note, mode,
                             payment_method, confirmed_at, hold_until)
    SELECT ${claimToken}, g.id, ${identity.inviteCode}, ${identity.guestName}, ${qty}, ${amountCents}, ${note}, ${mode},
           ${payment},
           CASE WHEN ${pending} THEN NULL ELSE now() END,
           CASE WHEN ${pending} THEN now() + make_interval(mins => ${holdMinutes}) ELSE NULL END
    FROM gifts g
    CROSS JOIN LATERAL (
      SELECT
        COALESCE(SUM(c.quantity) FILTER (WHERE c.mode IS DISTINCT FROM 'full'), 0)::int AS used,
        count(*) FILTER (WHERE c.mode = 'full')::int AS fulls
      FROM gift_claims c
      WHERE c.gift_id = g.id
        AND (c.confirmed_at IS NOT NULL OR c.hold_until > now())
    ) u
    WHERE g.id = ${giftId}
      AND g.active = true
      AND g.kind = ${kind}
      AND (
        ${rule} = 'free'
        OR (${rule} = 'single' AND u.fulls = 0 AND u.used < g.total_slots)
        OR (${rule} = 'fits' AND u.fulls = 0 AND u.used + ${qty} <= g.total_slots)
      )
    RETURNING id, hold_until
  `;

  let inserted: { id: number; hold_until: string | Date | null }[] = [];
  if (rule === 'free') {
    inserted = (await insertClaim(sql())) as typeof inserted;
  } else {
    // Transação SERIALIZABLE: dois cliques simultâneos não reservam a mesma coisa.
    // Em conflito o Postgres aborta uma delas (40001) e tentamos de novo, já vendo a reserva da outra.
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const q = sql();
        const [rows] = await q.transaction([insertClaim(q)], { isolationLevel: 'Serializable' });
        inserted = rows as typeof inserted;
        break;
      } catch (err) {
        if ((err as { code?: string }).code !== '40001' || attempt === 3) throw err;
        await new Promise((r) => setTimeout(r, 40 + Math.random() * 80));
      }
    }
  }

  if (!inserted[0]) {
    const error =
      mode === 'full'
        ? 'Ops! Esse presente acabou de ser escolhido por outra pessoa. Dá uma olhada nas outras sugestões 🙂'
        : mode === 'quota'
          ? 'Não há mais essa quantidade de cotas (ou alguém acabou de escolher o presente inteiro). Atualizamos a lista pra você.'
          : 'Ops! Alguém acabou de escolher esse presente. Dá uma olhada nas outras sugestões 🙂';
    return { ok: false, status: 409, error };
  }

  const hold = inserted[0].hold_until;
  return {
    ok: true,
    claimToken,
    giftId,
    giftTitle: gift.title,
    quantity: qty,
    amountCents,
    paymentMethod: payment,
    needsAddress,
    expiresAt: hold ? iso(hold) : null,
  };
}

/** Lista as reservas feitas pelo próprio convidado (por tokens salvos ou pelo código do convite dele). */
export async function listOwnClaims(opts: { inviteCode?: string; claimTokens?: string[] }) {
  await ensureSchema();
  const tokens = (opts.claimTokens ?? []).filter((t) => typeof t === 'string' && t.length >= 20 && t.length <= 64).slice(0, 30);
  const code = opts.inviteCode && isInviteCodeFormat(opts.inviteCode.toLowerCase()) ? opts.inviteCode.toLowerCase() : null;

  if (!code && tokens.length === 0) return [];

  const rows = (await sql()`
    SELECT c.claim_token, c.gift_id, c.quantity, c.amount_cents, c.created_at, c.confirmed_at, c.hold_until, c.mode,
           c.payment_method, c.custom_title, g.kind AS gift_kind, g.title AS gift_title
    FROM gift_claims c
    LEFT JOIN gifts g ON g.id = c.gift_id
    WHERE (${code}::text IS NOT NULL AND c.invite_code = ${code})
       OR c.claim_token = ANY(${tokens}::text[])
    ORDER BY c.created_at DESC
  `) as {
    claim_token: string;
    gift_id: number | null;
    quantity: number;
    amount_cents: number;
    created_at: string | Date;
    confirmed_at: string | Date | null;
    hold_until: string | Date | null;
    mode: string | null;
    payment_method: string | null;
    custom_title: string | null;
    gift_kind: string | null;
    gift_title: string | null;
  }[];

  return rows
    .map((r) => {
      const paymentMethod = (r.payment_method === 'card' || r.payment_method === 'pix' ? r.payment_method : null) as PaymentMethod | null;
      const isCustom = r.mode === 'custom';
      const isMessage = r.gift_id === null && r.amount_cents === 0 && !isCustom;
      return {
        claimToken: r.claim_token,
        giftId: r.gift_id,
        giftTitle: isCustom
          ? r.custom_title ?? 'Presente por conta própria'
          : r.gift_title ?? (isMessage ? 'Recado para os noivos' : 'Presente em dinheiro'),
        isMessage,
        isCustom,
        mode: (r.mode === 'full' || r.mode === 'quota' ? r.mode : null) as ClaimMode | null,
        paymentMethod,
        /** Reserva de algo a comprar na loja (precisa do endereço de entrega) */
        needsAddress: r.gift_kind === 'product' || r.mode === 'full' || isCustom,
        ...claimStatus(r.confirmed_at, r.hold_until),
        quantity: r.quantity,
        amountCents: r.amount_cents,
        createdAt: iso(r.created_at),
      };
    })
    // Tentativa de cartão que não foi paga não interessa ao convidado
    .filter((c) => !(c.paymentMethod === 'card' && c.status === 'expired'));
}

/** Nomes dos presentes "por conta própria" já registrados (sem quem deu), para ninguém repetir. */
export async function listCustomGiftTitles(): Promise<string[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT custom_title FROM gift_claims
    WHERE mode = 'custom' AND custom_title IS NOT NULL
    ORDER BY created_at DESC LIMIT 60
  `) as { custom_title: string }[];
  return rows.map((r) => r.custom_title);
}

export type ConfirmResult = { ok: true } | { ok: false; status: number; error: string };

/**
 * Marca uma reserva de loja como "já comprei". Se a reserva já tinha expirado, só confirma
 * se o item continuar livre (ninguém reservou no meio tempo), para não gerar presente repetido.
 * Pagamentos com cartão NUNCA são confirmados pelo convidado (só pelo Mercado Pago ou pelo admin).
 */
async function confirmClaimWhere(by: { token?: string; id?: number }, allowCard: boolean): Promise<ConfirmResult> {
  await ensureSchema();
  const token = by.token ?? null;
  const id = by.id ?? null;

  const run = (q: ReturnType<typeof sql>) => q`
    UPDATE gift_claims c SET confirmed_at = now()
    FROM gift_claims c0
    LEFT JOIN gifts g ON g.id = c0.gift_id
    WHERE c.id = c0.id
      AND (c.claim_token = ${token} OR c.id = ${id})
      AND c.confirmed_at IS NULL
      AND (${allowCard} OR c.payment_method IS DISTINCT FROM 'card')
      AND (
        c.hold_until > now()
        OR g.id IS NULL
        OR (c.mode IS NULL AND g.kind = 'quota')
        OR (
          c.mode = 'full'
          AND NOT EXISTS (
            SELECT 1 FROM gift_claims o
            WHERE o.gift_id = g.id AND o.id <> c.id AND o.mode = 'full'
              AND (o.confirmed_at IS NOT NULL OR o.hold_until > now())
          )
          AND COALESCE((
            SELECT SUM(o.quantity) FROM gift_claims o
            WHERE o.gift_id = g.id AND o.mode IS DISTINCT FROM 'full'
              AND (o.confirmed_at IS NOT NULL OR o.hold_until > now())
          ), 0) < g.total_slots
        )
        OR (
          (c.mode = 'quota' OR (c.mode IS NULL AND g.kind = 'product'))
          AND NOT EXISTS (
            SELECT 1 FROM gift_claims o
            WHERE o.gift_id = g.id AND o.id <> c.id AND o.mode = 'full'
              AND (o.confirmed_at IS NOT NULL OR o.hold_until > now())
          )
          AND COALESCE((
            SELECT SUM(o.quantity) FROM gift_claims o
            WHERE o.gift_id = g.id AND o.id <> c.id AND o.mode IS DISTINCT FROM 'full'
              AND (o.confirmed_at IS NOT NULL OR o.hold_until > now())
          ), 0) + c.quantity <= g.total_slots
        )
      )
    RETURNING c.id
  `;

  let updated: { id: number }[] = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const q = sql();
      const [rows] = await q.transaction([run(q)], { isolationLevel: 'Serializable' });
      updated = rows as typeof updated;
      break;
    } catch (err) {
      if ((err as { code?: string }).code !== '40001' || attempt === 3) throw err;
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 80));
    }
  }
  if (updated[0]) return { ok: true };

  const existing = (await sql()`
    SELECT confirmed_at, payment_method FROM gift_claims WHERE claim_token = ${token} OR id = ${id}
  `) as { confirmed_at: string | Date | null; payment_method: string | null }[];
  if (!existing[0]) return { ok: false, status: 404, error: 'Reserva não encontrada.' };
  if (existing[0].confirmed_at) return { ok: true }; // já estava confirmada
  if (existing[0].payment_method === 'card' && !allowCard) {
    return { ok: false, status: 409, error: 'Pagamentos no cartão são confirmados automaticamente pelo Mercado Pago.' };
  }
  return {
    ok: false,
    status: 409,
    error: 'Sua reserva tinha expirado e outra pessoa escolheu esse presente no meio tempo. Fala com os noivos pra gente acertar 🙂',
  };
}

export function confirmOwnClaim(claimToken: string): Promise<ConfirmResult> {
  if (typeof claimToken !== 'string' || claimToken.length < 20 || claimToken.length > 64) {
    return Promise.resolve({ ok: false, status: 400, error: 'Reserva inválida.' });
  }
  return confirmClaimWhere({ token: claimToken }, false);
}

export function confirmClaimAdmin(id: number): Promise<ConfirmResult> {
  if (!Number.isInteger(id) || id <= 0) return Promise.resolve({ ok: false, status: 400, error: 'Registro inválido.' });
  return confirmClaimWhere({ id }, true);
}

/**
 * "Desistir" pelo convidado. Tentativas de cartão não são apagadas, só expiram: se o pagamento
 * for aprovado depois (checkout ainda aberto em outra aba), ele ainda encontra o registro.
 * Cartão já pago não pode ser desfeito por aqui.
 */
export async function cancelOwnClaim(claimToken: string): Promise<'deleted' | 'expired' | 'paid' | 'not_found'> {
  if (typeof claimToken !== 'string' || claimToken.length < 20 || claimToken.length > 64) return 'not_found';
  await ensureSchema();
  const rows = (await sql()`
    SELECT id, payment_method, confirmed_at FROM gift_claims WHERE claim_token = ${claimToken}
  `) as { id: number; payment_method: string | null; confirmed_at: string | Date | null }[];
  const c = rows[0];
  if (!c) return 'not_found';
  if (c.payment_method === 'card') {
    if (c.confirmed_at) return 'paid';
    await sql()`UPDATE gift_claims SET hold_until = now() - interval '1 second' WHERE id = ${c.id} AND confirmed_at IS NULL`;
    return 'expired';
  }
  await sql()`DELETE FROM gift_claims WHERE id = ${c.id}`;
  return 'deleted';
}

/** Dados para abrir (ou reabrir) o checkout de uma cota no cartão ainda pendente. */
export async function getCardClaimForCheckout(
  claimToken: string,
): Promise<{ ok: true; title: string; amountCents: number } | { ok: false; status: number; error: string }> {
  if (typeof claimToken !== 'string' || claimToken.length < 20 || claimToken.length > 64) {
    return { ok: false, status: 400, error: 'Registro inválido.' };
  }
  await ensureSchema();
  const rows = (await sql()`
    SELECT c.id, c.amount_cents, c.quantity, c.confirmed_at, c.hold_until, c.payment_method, g.title
    FROM gift_claims c LEFT JOIN gifts g ON g.id = c.gift_id
    WHERE c.claim_token = ${claimToken}
  `) as {
    id: number;
    amount_cents: number;
    quantity: number;
    confirmed_at: string | Date | null;
    hold_until: string | Date | null;
    payment_method: string | null;
    title: string | null;
  }[];
  const c = rows[0];
  if (!c || c.payment_method !== 'card') return { ok: false, status: 404, error: 'Registro não encontrado.' };
  if (c.confirmed_at) return { ok: false, status: 409, error: 'Esse pagamento já foi confirmado. Obrigado! 💛' };
  if (!c.hold_until || new Date(c.hold_until).getTime() <= Date.now()) {
    return { ok: false, status: 410, error: 'O tempo para pagar acabou. É só escolher o presente de novo 🙂' };
  }
  // Mais uma janela para concluir o pagamento
  await sql()`
    UPDATE gift_claims SET hold_until = GREATEST(hold_until, now() + make_interval(mins => ${CARD_HOLD_MINUTES}))
    WHERE id = ${c.id} AND confirmed_at IS NULL
  `;
  const title = c.title ? (c.quantity > 1 ? `${c.quantity} cotas: ${c.title}` : c.title) : 'Presente para Michael e Camila';
  return { ok: true, title, amountCents: c.amount_cents };
}

/**
 * Aplica o resultado de um pagamento do Mercado Pago (já consultado na API, nunca vindo do navegador).
 * Aprovado → confirma (mesmo fora do prazo: o dinheiro entrou). Estornado → libera a cota de novo.
 */
export async function applyCardPayment(p: {
  id: string;
  status: string;
  amountCents: number;
  currency: string;
  externalReference: string | null;
}): Promise<'confirmed' | 'already' | 'reverted' | 'ignored' | 'not_found'> {
  const token = p.externalReference;
  if (!token || token.length < 20 || token.length > 64) return 'ignored';
  await ensureSchema();
  const rows = (await sql()`
    SELECT id, amount_cents, confirmed_at, payment_method, payment_ref FROM gift_claims WHERE claim_token = ${token}
  `) as { id: number; amount_cents: number; confirmed_at: string | Date | null; payment_method: string | null; payment_ref: string | null }[];
  const c = rows[0];
  if (!c) {
    console.error('[mercadopago] pagamento sem registro', p.id, p.status);
    return 'not_found';
  }
  if (c.payment_method !== 'card') return 'ignored';

  if (p.status === 'approved') {
    if (p.currency !== 'BRL' || p.amountCents + 1 < c.amount_cents) {
      console.error('[mercadopago] valor/moeda não conferem', p.id, p.amountCents, c.amount_cents, p.currency);
      return 'ignored';
    }
    if (c.confirmed_at) {
      if (!c.payment_ref) await sql()`UPDATE gift_claims SET payment_ref = ${p.id} WHERE id = ${c.id}`;
      return 'already';
    }
    await sql()`UPDATE gift_claims SET confirmed_at = now(), payment_ref = ${p.id} WHERE id = ${c.id} AND confirmed_at IS NULL`;
    return 'confirmed';
  }

  if ((p.status === 'refunded' || p.status === 'charged_back') && c.confirmed_at && c.payment_ref === p.id) {
    await sql()`UPDATE gift_claims SET confirmed_at = NULL, hold_until = now() - interval '1 second' WHERE id = ${c.id}`;
    return 'reverted';
  }
  return 'ignored';
}

/** Status atual de um registro (para a tela de retorno do pagamento). */
export async function getClaimStatusByToken(claimToken: string) {
  if (typeof claimToken !== 'string' || claimToken.length < 20 || claimToken.length > 64) return null;
  await ensureSchema();
  const rows = (await sql()`
    SELECT confirmed_at, hold_until, payment_method FROM gift_claims WHERE claim_token = ${claimToken}
  `) as { confirmed_at: string | Date | null; hold_until: string | Date | null; payment_method: string | null }[];
  return rows[0] ? claimStatus(rows[0].confirmed_at, rows[0].hold_until) : null;
}

export async function listGiftClaimsAdmin(): Promise<GiftClaimRecord[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT
      c.id,
      c.claim_token,
      c.gift_id,
      g.title AS gift_title,
      g.kind AS gift_kind,
      c.invite_code,
      i.label AS invite_label,
      c.guest_name,
      c.quantity,
      c.amount_cents,
      c.note,
      c.mode,
      c.payment_method,
      c.payment_ref,
      c.custom_title,
      c.custom_url,
      c.confirmed_at,
      c.hold_until,
      c.created_at
    FROM gift_claims c
    LEFT JOIN gifts g ON g.id = c.gift_id
    LEFT JOIN invites i ON i.code = c.invite_code
    ORDER BY c.created_at DESC
  `) as {
    id: number;
    claim_token: string;
    gift_id: number | null;
    gift_title: string | null;
    gift_kind: string | null;
    invite_code: string | null;
    invite_label: string | null;
    guest_name: string;
    quantity: number;
    amount_cents: number;
    note: string | null;
    mode: string | null;
    payment_method: string | null;
    payment_ref: string | null;
    custom_title: string | null;
    custom_url: string | null;
    confirmed_at: string | Date | null;
    hold_until: string | Date | null;
    created_at: string | Date;
  }[];

  return rows.map((r) => ({
    id: r.id,
    ...claimStatus(r.confirmed_at, r.hold_until),
    claimToken: r.claim_token,
    giftId: r.gift_id,
    giftTitle: r.gift_title,
    giftKind: r.mode === 'custom' ? 'custom' : r.gift_id === null ? 'symbolic_pix' : parseKind(r.gift_kind ?? 'quota'),
    customTitle: r.custom_title,
    customUrl: r.custom_url,
    mode: r.mode === 'full' || r.mode === 'quota' ? r.mode : null,
    paymentMethod: r.payment_method === 'card' || r.payment_method === 'pix' ? r.payment_method : null,
    paymentRef: r.payment_ref,
    inviteCode: r.invite_code,
    inviteLabel: r.invite_label,
    guestName: r.guest_name,
    quantity: r.quantity,
    amountCents: r.amount_cents,
    note: r.note,
    createdAt: iso(r.created_at),
  }));
}

export async function deleteGiftClaimAdmin(id: number): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  await sql()`DELETE FROM gift_claims WHERE id = ${id}`;
}

/* ------------------------------------------------------------------ */
/* Admin Stats                                                         */
/* ------------------------------------------------------------------ */

export interface Stats {
  responses: number;
  confirmed: number;
  declined: number;
  adults: number;
  children: number;
  companions: number;
  participants: number;
  estimatedTotal: number;
}

export function computeStats(list: Pick<Rsvp, 'attending' | 'extraAdults' | 'children'>[]): Stats {
  const s: Stats = { responses: list.length, confirmed: 0, declined: 0, adults: 0, children: 0, companions: 0, participants: 0, estimatedTotal: 0 };
  for (const r of list) {
    if (!r.attending) {
      s.declined++;
      continue;
    }
    s.confirmed++;
    s.adults += 1 + r.extraAdults;
    s.children += r.children;
    s.companions += r.extraAdults + r.children;
  }
  s.participants = s.adults + s.children;
  s.estimatedTotal = s.adults * PRICING.adult + s.children * PRICING.child;
  return s;
}

export async function listRsvps(): Promise<Rsvp[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT r.*, i.label AS invite_label FROM rsvps r
    LEFT JOIN invites i ON i.code = r.invite_code
    ORDER BY r.updated_at DESC
  `) as RsvpRow[];
  return rows.map(toRsvp);
}

export async function updateRsvpAdmin(
  id: number,
  input: {
    fullName: string;
    attending: boolean;
    extraAdults: number;
    children: number;
    companionNames: string[];
  },
): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  const fullName = input.fullName.trim().replace(/\s+/g, ' ').slice(0, 120);
  if (fullName.length < 2) throw new Error('Informe o nome.');
  const attending = Boolean(input.attending);
  const extraAdults = attending ? clampCompanions(input.extraAdults) : 0;
  const children = attending ? clampCompanions(input.children) : 0;
  const names = attending
    ? input.companionNames
        .map((n) => n.trim().replace(/\s+/g, ' ').slice(0, 120))
        .filter(Boolean)
    : [];
  const namesJson = JSON.stringify(names);

  await sql()`
    UPDATE rsvps
    SET full_name = ${fullName},
        attending = ${attending},
        extra_adults = ${extraAdults},
        children = ${children},
        companion_names = ${namesJson}::jsonb,
        updated_at = now()
    WHERE id = ${id}
  `;
}

export async function deleteRsvp(id: number): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  await sql()`DELETE FROM rsvps WHERE id = ${id}`;
}
