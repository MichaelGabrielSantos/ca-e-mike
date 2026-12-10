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
  /** Endereço de entrega dos presentes comprados em loja (só é mostrado a quem reservou um produto). */
  deliveryAddress: string;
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

/**
 * quota   = cota via Pix (sem limite, itens bem-humorados)
 * product = produto comprado na loja (1+ unidades, vários links de loja)
 * hybrid  = produto caro: dá para ajudar com cotas OU comprar inteiro pelos links.
 *           total_slots = nº de cotas, price_cents = valor de cada cota.
 *           Comprar inteiro é possível mesmo com cotas já dadas, mas encerra o item (some da lista
 *           e as cotas fecham). Completar todas as cotas também encerra o item.
 */
export type GiftKind = 'quota' | 'product' | 'hybrid';
export type ClaimMode = 'quota' | 'full';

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
 * Reserva de produto (comprar na loja) segura o item por HOLD_HOURS.
 * Se a pessoa não confirmar "já comprei" nesse prazo, a reserva expira e o item volta para a lista.
 * Cotas via Pix e Pix simbólico já nascem confirmados (o aviso vem depois do pagamento).
 */
export const HOLD_HOURS = 48;

export type ClaimStatus = 'confirmed' | 'pending' | 'expired';

function claimStatus(confirmedAt: string | Date | null, createdAt: string | Date): {
  status: ClaimStatus;
  expiresAt: string | null;
} {
  if (confirmedAt) return { status: 'confirmed', expiresAt: null };
  const expires = new Date(new Date(createdAt).getTime() + HOLD_HOURS * 3600_000);
  return { status: expires.getTime() > Date.now() ? 'pending' : 'expired', expiresAt: expires.toISOString() };
}

export interface GiftClaimRecord {
  id: number;
  claimToken: string;
  giftId: number | null;
  giftTitle: string | null;
  giftKind: GiftKind | 'symbolic_pix';
  mode: ClaimMode | null;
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

function toGiftItem(r: GiftRow, hideQuotaClaims = false): GiftItemRecord {
  const kind = parseKind(r.kind);
  const total = Math.max(1, Number(r.total_slots) || 1);
  const rawClaimed = Math.max(0, Number(r.claimed_slots) || 0);
  const claimed = hideQuotaClaims && kind === 'quota' ? 0 : rawClaimed;
  const available = kind === 'quota' ? 99 : Math.max(0, total - rawClaimed);
  let storeLinks = sanitizeStoreLinks(r.store_links);
  if (storeLinks.length === 0 && r.product_url) storeLinks = sanitizeStoreLinks([{ label: '', url: r.product_url }]);

  return {
    id: r.id,
    title: r.title,
    description: r.description,
    kind,
    priceCents: Math.max(0, Number(r.price_cents) || 0),
    totalSlots: total,
    claimedSlots: claimed,
    availableSlots: available,
    productUrl: storeLinks[0]?.url ?? r.product_url,
    storeLinks,
    fullAvailable: kind === 'hybrid' && (Number(r.full_claims) || 0) === 0,
    imageUrl: r.image_url ?? null,
    emoji: r.emoji,
    active: Boolean(r.active),
    sortOrder: Number(r.sort_order) || 0,
  };
}

/** Item já esgotado: produto sem unidades, ou híbrido comprado inteiro / com cotas completas. */
function isExhausted(g: GiftItemRecord): boolean {
  if (g.kind === 'product') return g.availableSlots <= 0;
  if (g.kind === 'hybrid') return !g.fullAvailable || g.availableSlots <= 0;
  return false;
}

/** Lista pública: só itens ativos que ainda podem ser escolhidos (os esgotados somem). */
export async function listPublicGifts(): Promise<GiftItemRecord[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT
      g.*,
      COALESCE((SELECT SUM(c.quantity)::int FROM gift_claims c WHERE c.gift_id = g.id AND c.mode IS DISTINCT FROM 'full'
        AND (c.confirmed_at IS NOT NULL OR c.created_at > now() - make_interval(hours => ${HOLD_HOURS}))), 0) AS claimed_slots,
      (SELECT count(*)::int FROM gift_claims c WHERE c.gift_id = g.id AND c.mode = 'full'
        AND (c.confirmed_at IS NOT NULL OR c.created_at > now() - make_interval(hours => ${HOLD_HOURS}))) AS full_claims
    FROM gifts g
    WHERE g.active = true
    ORDER BY g.sort_order ASC, g.id ASC
  `) as GiftRow[];
  return rows.map((r) => toGiftItem(r, true)).filter((g) => !isExhausted(g));
}

export async function listAllGiftsAdmin(): Promise<GiftItemRecord[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT
      g.*,
      COALESCE((SELECT SUM(c.quantity)::int FROM gift_claims c WHERE c.gift_id = g.id AND c.mode IS DISTINCT FROM 'full'
        AND (c.confirmed_at IS NOT NULL OR c.created_at > now() - make_interval(hours => ${HOLD_HOURS}))), 0) AS claimed_slots,
      (SELECT count(*)::int FROM gift_claims c WHERE c.gift_id = g.id AND c.mode = 'full'
        AND (c.confirmed_at IS NOT NULL OR c.created_at > now() - make_interval(hours => ${HOLD_HOURS}))) AS full_claims
    FROM gifts g
    ORDER BY g.sort_order ASC, g.id ASC
  `) as GiftRow[];
  return rows.map((r) => toGiftItem(r, false));
}

export interface CreateGiftInput {
  title: string;
  description?: string;
  kind: GiftKind;
  /**
   * quota: valor de cada cota; product: valor aproximado (pode ser 0);
   * hybrid: valor TOTAL aproximado do item.
   */
  priceReais: number;
  /** hybrid: valor de cada cota (o nº de cotas é calculado: total ÷ cota, arredondado para cima) */
  quotaReais?: number;
  totalSlots?: number;
  storeLinks?: StoreLink[];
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
  const kind = parseKind(input.kind);
  const toCents = (reais: unknown) => Math.max(0, Math.round((Number(reais) || 0) * 100));

  let priceCents = toCents(input.priceReais);
  let totalSlots = Math.min(200, Math.max(1, Math.floor(Number(input.totalSlots) || 1)));

  if (kind === 'quota' && priceCents < 100) {
    throw new Error('Para presente em cotas via Pix, informe o valor de cada cota (ex.: 50).');
  }
  if (kind === 'hybrid') {
    const totalCents = priceCents;
    const quotaCents = toCents(input.quotaReais);
    if (totalCents < 100) throw new Error('Informe o valor total aproximado do presente (ex.: 2000).');
    if (quotaCents < 100) throw new Error('Informe o valor de cada cota (ex.: 100).');
    if (quotaCents > totalCents) throw new Error('A cota não pode ser maior que o valor total.');
    totalSlots = Math.ceil(totalCents / quotaCents);
    if (totalSlots > 200) throw new Error('Cotas demais: aumente o valor de cada cota (máximo de 200 cotas).');
    priceCents = quotaCents;
  }

  const storeLinks = kind === 'quota' ? [] : sanitizeStoreLinks(input.storeLinks);
  if (kind !== 'quota' && storeLinks.length === 0) {
    throw new Error('Adicione pelo menos um link de loja (começando com https://).');
  }
  const productUrl = storeLinks[0]?.url ?? null;

  let imageUrl = sanitizeImageInput(input.imageUrl);
  let autoTitle: string | null = null;

  // Sem foto manual: tenta extrair foto/título da página da primeira loja
  if (productUrl && (!imageUrl || input.title.trim().length < 3)) {
    const scraped = await scrapeProductPreview(productUrl);
    if (!imageUrl && scraped.imageUrl) imageUrl = scraped.imageUrl.slice(0, 1000);
    if (scraped.title) autoTitle = scraped.title;
  }

  const finalTitle = (input.title.trim() || autoTitle || '').replace(/\s+/g, ' ').slice(0, 120);
  if (finalTitle.length < 3) throw new Error('Informe um título para o presente.');

  const emoji = input.emoji?.trim().slice(0, 8) || (kind === 'quota' ? '✨' : '🎁');
  const linksJson = JSON.stringify(storeLinks);

  const rows = (await sql()`
    INSERT INTO gifts (title, description, kind, price_cents, total_slots, product_url, store_links, image_url, emoji)
    VALUES (${finalTitle}, ${description}, ${kind}, ${priceCents}, ${totalSlots}, ${productUrl}, ${linksJson}::jsonb, ${imageUrl}, ${emoji})
    RETURNING *, 0 AS claimed_slots
  `) as GiftRow[];
  return toGiftItem(rows[0]);
}

/** Troca a lista de links de loja de um presente já cadastrado. */
export async function updateGiftStoreLinks(id: number, links: StoreLink[]): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  const clean = sanitizeStoreLinks(links);
  const rows = (await sql()`SELECT kind FROM gifts WHERE id = ${id}`) as { kind: string }[];
  if (!rows[0]) throw new Error('Presente não encontrado.');
  if (parseKind(rows[0].kind) !== 'quota' && clean.length === 0) {
    throw new Error('Deixe pelo menos um link de loja.');
  }
  await sql()`
    UPDATE gifts SET store_links = ${JSON.stringify(clean)}::jsonb, product_url = ${clean[0]?.url ?? null}
    WHERE id = ${id}
  `;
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
  | {
      ok: true;
      claimToken: string;
      giftId: number | null;
      quantity: number;
      amountCents: number;
      /** Reservou algo para comprar na loja: a tela mostra o endereço de entrega. */
      needsAddress: boolean;
      /** Reserva de loja: até quando vale sem confirmar "já comprei" */
      expiresAt: string | null;
    }
  | { ok: false; status: number; error: string };

export async function claimGift(params: {
  giftId: number | null; // null = Pix simbólico livre
  quantity?: number;
  /** Só para presentes híbridos: ajudar com cotas ou comprar o item inteiro */
  mode?: ClaimMode;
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
      INSERT INTO gift_claims (claim_token, gift_id, invite_code, guest_name, quantity, amount_cents, note, confirmed_at)
      VALUES (${claimToken}, NULL, ${identity.inviteCode}, ${identity.guestName}, 1, ${cents}, ${note}, now())
    `;
    return { ok: true, claimToken, giftId: null, quantity: 1, amountCents: cents, needsAddress: false, expiresAt: null };
  }

  // Caso 2: cota(s) via Pix ou reserva de produto
  const giftId = Number(params.giftId);
  if (!Number.isInteger(giftId) || giftId <= 0) {
    return { ok: false, status: 400, error: 'Presente inválido.' };
  }

  const giftRows = (await sql()`SELECT kind, active, price_cents, total_slots FROM gifts WHERE id = ${giftId}`) as {
    kind: string;
    active: boolean;
    price_cents: number;
    total_slots: number;
  }[];
  const gift = giftRows[0];
  if (!gift || !gift.active) {
    return { ok: false, status: 404, error: 'Esse presente não está mais disponível na lista.' };
  }
  const kind = parseKind(gift.kind);
  const unitCents = Math.max(0, Number(gift.price_cents) || 0);

  // Regras por tipo:
  // - quota: sem limite, até 20 cotas por registro
  // - product: 1 unidade por reserva, até acabar as unidades
  // - hybrid 'quota': cotas até completar o total, enquanto ninguém comprou inteiro
  // - hybrid 'full': uma única pessoa compra o item inteiro, enquanto as cotas não completaram;
  //   depois disso o item está encerrado (nem cota, nem outra compra)
  const mode: ClaimMode | null = kind === 'hybrid' ? (params.mode === 'full' ? 'full' : 'quota') : null;
  const askedQty = Math.min(MAX_QUOTA_QTY, Math.max(1, Math.floor(Number(params.quantity) || 1)));
  const qty = kind === 'product' || mode === 'full' ? 1 : askedQty;
  const amountCents = kind === 'product' ? unitCents : mode === 'full' ? 0 : unitCents * qty;
  const needsAddress = kind === 'product' || mode === 'full';
  const rule = kind === 'quota' ? 'free' : mode === 'full' ? 'single' : 'fits';

  const insertClaim = (q: ReturnType<typeof sql>) => q`
    INSERT INTO gift_claims (claim_token, gift_id, invite_code, guest_name, quantity, amount_cents, note, mode, confirmed_at)
    SELECT ${claimToken}, g.id, ${identity.inviteCode}, ${identity.guestName}, ${qty}, ${amountCents}, ${note}, ${mode},
           CASE WHEN ${needsAddress} THEN NULL ELSE now() END
    FROM gifts g
    CROSS JOIN LATERAL (
      SELECT
        COALESCE(SUM(c.quantity) FILTER (WHERE c.mode IS DISTINCT FROM 'full'), 0)::int AS used,
        count(*) FILTER (WHERE c.mode = 'full')::int AS fulls
      FROM gift_claims c
      WHERE c.gift_id = g.id
        AND (c.confirmed_at IS NOT NULL OR c.created_at > now() - make_interval(hours => ${HOLD_HOURS}))
    ) u
    WHERE g.id = ${giftId}
      AND g.active = true
      AND g.kind = ${kind}
      AND (
        ${rule} = 'free'
        OR (${rule} = 'single' AND u.fulls = 0 AND u.used < g.total_slots)
        OR (${rule} = 'fits' AND u.fulls = 0 AND u.used + ${qty} <= g.total_slots)
      )
    RETURNING id, created_at
  `;

  let inserted: { id: number; created_at: string | Date }[] = [];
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

  const expiresAt = needsAddress ? claimStatus(null, inserted[0].created_at).expiresAt : null;
  return { ok: true, claimToken, giftId, quantity: qty, amountCents, needsAddress, expiresAt };
}

/** Lista as reservas feitas pelo próprio convidado (por tokens salvos ou pelo código do convite dele). */
export async function listOwnClaims(opts: { inviteCode?: string; claimTokens?: string[] }) {
  await ensureSchema();
  const tokens = (opts.claimTokens ?? []).filter((t) => typeof t === 'string' && t.length >= 20 && t.length <= 64).slice(0, 30);
  const code = opts.inviteCode && isInviteCodeFormat(opts.inviteCode.toLowerCase()) ? opts.inviteCode.toLowerCase() : null;

  if (!code && tokens.length === 0) return [];

  const rows = (await sql()`
    SELECT c.claim_token, c.gift_id, c.quantity, c.amount_cents, c.created_at, c.confirmed_at, c.mode, g.kind AS gift_kind,
           g.title AS gift_title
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
    mode: string | null;
    gift_kind: string | null;
    gift_title: string | null;
  }[];

  return rows.map((r) => ({
    claimToken: r.claim_token,
    giftId: r.gift_id,
    giftTitle: r.gift_title ?? 'Mimo / Pix simbólico',
    mode: (r.mode === 'full' || r.mode === 'quota' ? r.mode : null) as ClaimMode | null,
    /** Reserva de algo a comprar na loja (precisa do endereço de entrega) */
    needsAddress: r.gift_kind === 'product' || r.mode === 'full',
    ...claimStatus(r.confirmed_at, r.created_at),
    quantity: r.quantity,
    amountCents: r.amount_cents,
    createdAt: iso(r.created_at),
  }));
}

export type ConfirmResult = { ok: true } | { ok: false; status: number; error: string };

/**
 * Marca uma reserva de loja como "já comprei". Se a reserva já tinha expirado, só confirma
 * se o item continuar livre (ninguém reservou no meio tempo), para não gerar presente repetido.
 */
async function confirmClaimWhere(by: { token?: string; id?: number }): Promise<ConfirmResult> {
  await ensureSchema();
  const token = by.token ?? null;
  const id = by.id ?? null;

  const run = (q: ReturnType<typeof sql>) => q`
    UPDATE gift_claims c SET confirmed_at = now()
    FROM gifts g
    WHERE c.gift_id = g.id
      AND (c.claim_token = ${token} OR c.id = ${id})
      AND c.confirmed_at IS NULL
      AND (
        c.created_at > now() - make_interval(hours => ${HOLD_HOURS})
        OR (
          c.mode = 'full'
          AND NOT EXISTS (
            SELECT 1 FROM gift_claims o
            WHERE o.gift_id = g.id AND o.id <> c.id AND o.mode = 'full'
              AND (o.confirmed_at IS NOT NULL OR o.created_at > now() - make_interval(hours => ${HOLD_HOURS}))
          )
          AND COALESCE((
            SELECT SUM(o.quantity) FROM gift_claims o
            WHERE o.gift_id = g.id AND o.mode IS DISTINCT FROM 'full'
              AND (o.confirmed_at IS NOT NULL OR o.created_at > now() - make_interval(hours => ${HOLD_HOURS}))
          ), 0) < g.total_slots
        )
        OR (
          c.mode IS NULL AND g.kind = 'product'
          AND COALESCE((
            SELECT SUM(o.quantity) FROM gift_claims o
            WHERE o.gift_id = g.id AND o.id <> c.id
              AND (o.confirmed_at IS NOT NULL OR o.created_at > now() - make_interval(hours => ${HOLD_HOURS}))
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
    SELECT confirmed_at FROM gift_claims WHERE claim_token = ${token} OR id = ${id}
  `) as { confirmed_at: string | Date | null }[];
  if (!existing[0]) return { ok: false, status: 404, error: 'Reserva não encontrada.' };
  if (existing[0].confirmed_at) return { ok: true }; // já estava confirmada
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
  return confirmClaimWhere({ token: claimToken });
}

export function confirmClaimAdmin(id: number): Promise<ConfirmResult> {
  if (!Number.isInteger(id) || id <= 0) return Promise.resolve({ ok: false, status: 400, error: 'Registro inválido.' });
  return confirmClaimWhere({ id });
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
      c.mode,
      c.confirmed_at,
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
    confirmed_at: string | Date | null;
    created_at: string | Date;
  }[];

  return rows.map((r) => ({
    id: r.id,
    ...claimStatus(r.confirmed_at, r.created_at),
    claimToken: r.claim_token,
    giftId: r.gift_id,
    giftTitle: r.gift_title,
    giftKind: r.gift_id === null ? 'symbolic_pix' : parseKind(r.gift_kind ?? 'quota'),
    mode: r.mode === 'full' || r.mode === 'quota' ? r.mode : null,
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
