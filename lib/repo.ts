import { randomBytes } from 'node:crypto';
import { ensureSchema, sql } from './db';
import { scrapeProductPreview } from './og-scraper';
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

export type GiftKind = 'quota' | 'product';

export interface GiftItemRecord {
  id: number;
  title: string;
  description: string | null;
  kind: GiftKind;
  priceCents: number;
  totalSlots: number;
  claimedSlots: number;
  availableSlots: number;
  productUrl: string | null;
  imageUrl: string | null;
  emoji: string | null;
  active: boolean;
  sortOrder: number;
}

export interface GiftClaimRecord {
  id: number;
  claimToken: string;
  giftId: number | null;
  giftTitle: string | null;
  giftKind: GiftKind | 'symbolic_pix';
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
      (SELECT count(*)::int FROM gift_claims gc WHERE gc.invite_code = i.code) AS gifts_count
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
    };
  });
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
/* Lista de Presentes (Cotas bem-humoradas, Produtos e Pix simbólico)  */
/* ------------------------------------------------------------------ */

interface GiftRow {
  id: number;
  title: string;
  description: string | null;
  kind: string;
  price_cents: number;
  total_slots: number;
  claimed_slots: number;
  product_url: string | null;
  image_url: string | null;
  emoji: string | null;
  active: boolean;
  sort_order: number;
}

function toGiftItem(r: GiftRow, hideQuotaClaims = false): GiftItemRecord {
  const kind: GiftKind = r.kind === 'product' ? 'product' : 'quota';
  const total = Math.max(1, Number(r.total_slots) || 1);
  const rawClaimed = Math.max(0, Number(r.claimed_slots) || 0);
  const claimed = hideQuotaClaims && kind === 'quota' ? 0 : rawClaimed;
  const available = kind === 'quota' ? 99 : Math.max(0, total - rawClaimed);

  return {
    id: r.id,
    title: r.title,
    description: r.description,
    kind,
    priceCents: Math.max(0, Number(r.price_cents) || 0),
    totalSlots: total,
    claimedSlots: claimed,
    availableSlots: available,
    productUrl: r.product_url,
    imageUrl: r.image_url ?? null,
    emoji: r.emoji,
    active: Boolean(r.active),
    sortOrder: Number(r.sort_order) || 0,
  };
}

export async function listPublicGifts(): Promise<GiftItemRecord[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT
      g.*,
      COALESCE((SELECT SUM(c.quantity)::int FROM gift_claims c WHERE c.gift_id = g.id), 0) AS claimed_slots
    FROM gifts g
    WHERE g.active = true
    ORDER BY g.sort_order ASC, g.id ASC
  `) as GiftRow[];
  return rows.map((r) => toGiftItem(r, true));
}

export async function listAllGiftsAdmin(): Promise<GiftItemRecord[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT
      g.*,
      COALESCE((SELECT SUM(c.quantity)::int FROM gift_claims c WHERE c.gift_id = g.id), 0) AS claimed_slots
    FROM gifts g
    ORDER BY g.sort_order ASC, g.id ASC
  `) as GiftRow[];
  return rows.map((r) => toGiftItem(r, false));
}

export interface CreateGiftInput {
  title: string;
  description?: string;
  kind: GiftKind;
  /** Valor em reais da cota (para quota) ou valor estimado do produto (para product, pode ser 0) */
  priceReais: number;
  totalSlots?: number;
  productUrl?: string;
  imageUrl?: string;
  emoji?: string;
}

function sanitizeImageInput(raw?: string): string | null {
  const s = (raw ?? '').trim();
  if (!s) return null;
  if (/^data:image\/(webp|jpeg|jpg|png|gif);base64,/i.test(s)) {
    if (s.length > 500_000) throw new Error('A imagem enviada é muito grande. Tente uma imagem menor.');
    return s;
  }
  if (/^https?:\/\//i.test(s) || s.startsWith('/')) {
    return s.slice(0, 1000);
  }
  return null;
}

export async function createGift(input: CreateGiftInput): Promise<GiftItemRecord> {
  await ensureSchema();
  const description = input.description?.trim().slice(0, 300) || null;
  const kind: GiftKind = input.kind === 'product' ? 'product' : 'quota';
  const priceCents = Math.max(0, Math.round((Number(input.priceReais) || 0) * 100));
  if (kind === 'quota' && priceCents < 100) {
    throw new Error('Para presente em cotas via Pix, informe o valor de cada cota (ex.: 50).');
  }
  const totalSlots = Math.min(200, Math.max(1, Math.floor(Number(input.totalSlots) || 1)));
  let productUrl: string | null = null;
  if (kind === 'product' && input.productUrl?.trim()) {
    const rawUrl = input.productUrl.trim();
    if (!/^https?:\/\//i.test(rawUrl)) throw new Error('O link do produto deve começar com https://');
    productUrl = rawUrl.slice(0, 500);
  }

  let imageUrl = sanitizeImageInput(input.imageUrl);
  let autoTitle: string | null = null;

  // Se for produto com link e nenhuma foto manual foi enviada, extrai automaticamente da página da loja!
  if (productUrl && (!imageUrl || input.title.trim().length < 3)) {
    const scraped = await scrapeProductPreview(productUrl);
    if (!imageUrl && scraped.imageUrl) imageUrl = scraped.imageUrl.slice(0, 1000);
    if (scraped.title) autoTitle = scraped.title;
  }

  const finalTitle = (input.title.trim() || autoTitle || '').replace(/\s+/g, ' ').slice(0, 120);
  if (finalTitle.length < 3) throw new Error('Informe um título para o presente.');

  const emoji = input.emoji?.trim().slice(0, 8) || (kind === 'product' ? '🎁' : '✨');

  const rows = (await sql()`
    INSERT INTO gifts (title, description, kind, price_cents, total_slots, product_url, image_url, emoji)
    VALUES (${finalTitle}, ${description}, ${kind}, ${priceCents}, ${totalSlots}, ${productUrl}, ${imageUrl}, ${emoji})
    RETURNING *, 0 AS claimed_slots
  `) as GiftRow[];
  return toGiftItem(rows[0]);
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

export type ClaimGiftResult =
  | { ok: true; claimToken: string; giftId: number | null; quantity: number; amountCents: number }
  | { ok: false; status: number; error: string };

export async function claimGift(params: {
  giftId: number | null; // null = Pix simbólico livre
  quantity?: number;
  symbolicAmountReais?: number;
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
      error: 'Escreve seu nome rapidinho para a gente saber de quem veio o presente 🙂',
    };
  }

  const note = params.note ? params.note.trim().slice(0, 350) : null;
  const claimToken = newEditToken();

  // Caso 1: Pix simbólico de valor livre (não consome cotas de item específico)
  if (params.giftId === null) {
    const cents = Math.min(5_000_000, Math.max(0, Math.round((Number(params.symbolicAmountReais) || 0) * 100)));
    await sql()`
      INSERT INTO gift_claims (claim_token, gift_id, invite_code, guest_name, quantity, amount_cents, note)
      VALUES (${claimToken}, NULL, ${identity.inviteCode}, ${identity.guestName}, 1, ${cents}, ${note})
    `;
    return { ok: true, claimToken, giftId: null, quantity: 1, amountCents: cents };
  }

  // Caso 2: cota(s) via Pix ou reserva de produto
  const giftId = Number(params.giftId);
  if (!Number.isInteger(giftId) || giftId <= 0) {
    return { ok: false, status: 400, error: 'Presente inválido.' };
  }

  const giftRows = (await sql()`SELECT kind, active FROM gifts WHERE id = ${giftId}`) as { kind: string; active: boolean }[];
  const gift = giftRows[0];
  if (!gift || !gift.active) {
    return { ok: false, status: 404, error: 'Esse presente não está mais disponível na lista.' };
  }

  // Produto é sempre 1 unidade por reserva; cota aceita até 20 (mesmo limite da tela)
  const qty = gift.kind === 'product' ? 1 : Math.min(MAX_QUOTA_QTY, Math.max(1, Math.floor(Number(params.quantity) || 1)));

  const insertClaim = (q: ReturnType<typeof sql>) => q`
    INSERT INTO gift_claims (claim_token, gift_id, invite_code, guest_name, quantity, amount_cents, note)
    SELECT ${claimToken}, g.id, ${identity.inviteCode}, ${identity.guestName}, ${qty}, g.price_cents * ${qty}, ${note}
    FROM gifts g
    WHERE g.id = ${giftId}
      AND g.active = true
      AND (
        g.kind = 'quota'
        OR COALESCE((SELECT SUM(c.quantity)::int FROM gift_claims c WHERE c.gift_id = g.id), 0) + ${qty} <= g.total_slots
      )
    RETURNING id, amount_cents
  `;

  let inserted: { id: number; amount_cents: number }[] = [];
  if (gift.kind === 'quota') {
    inserted = (await insertClaim(sql())) as typeof inserted;
  } else {
    // Produto: transação SERIALIZABLE impede que dois cliques simultâneos reservem o mesmo item.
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
    return {
      ok: false,
      status: 409,
      error: 'Ops! Alguém acabou de escolher esse presente. Dá uma olhada nas outras sugestões 🙂',
    };
  }

  return {
    ok: true,
    claimToken,
    giftId,
    quantity: qty,
    amountCents: Number(inserted[0].amount_cents) || 0,
  };
}

/** Lista as reservas feitas pelo próprio convidado (por tokens salvos ou pelo código do convite dele). */
export async function listOwnClaims(opts: { inviteCode?: string; claimTokens?: string[] }) {
  await ensureSchema();
  const tokens = (opts.claimTokens ?? []).filter((t) => typeof t === 'string' && t.length >= 20 && t.length <= 64).slice(0, 30);
  const code = opts.inviteCode && isInviteCodeFormat(opts.inviteCode.toLowerCase()) ? opts.inviteCode.toLowerCase() : null;

  if (!code && tokens.length === 0) return [];

  const rows = (await sql()`
    SELECT c.claim_token, c.gift_id, c.quantity, c.amount_cents, c.created_at, g.title AS gift_title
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
    gift_title: string | null;
  }[];

  return rows.map((r) => ({
    claimToken: r.claim_token,
    giftId: r.gift_id,
    giftTitle: r.gift_title ?? 'Mimo / Pix simbólico',
    quantity: r.quantity,
    amountCents: r.amount_cents,
    createdAt: iso(r.created_at),
  }));
}

export async function cancelOwnClaim(claimToken: string): Promise<boolean> {
  if (typeof claimToken !== 'string' || claimToken.length < 20 || claimToken.length > 64) return false;
  await ensureSchema();
  const rows = (await sql()`DELETE FROM gift_claims WHERE claim_token = ${claimToken} RETURNING id`) as { id: number }[];
  return Boolean(rows[0]);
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
    created_at: string | Date;
  }[];

  return rows.map((r) => ({
    id: r.id,
    claimToken: r.claim_token,
    giftId: r.gift_id,
    giftTitle: r.gift_title,
    giftKind: r.gift_id === null ? 'symbolic_pix' : r.gift_kind === 'product' ? 'product' : 'quota',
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
