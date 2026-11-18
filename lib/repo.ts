import { randomBytes } from 'node:crypto';
import { ensureSchema, sql } from './db';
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
}

export interface Invite {
  code: string;
  label: string;
  maxCompanions: number;
  createdAt: string;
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
    defaultMaxCompanions: clampCompanions(Number(map.default_max_companions ?? 1)),
    rsvpOpen: (map.rsvp_open ?? '1') === '1',
  };
}

export async function updateSettings(s: Partial<Settings>): Promise<void> {
  await ensureSchema();
  const q = sql();
  if (s.defaultMaxCompanions !== undefined) {
    const v = String(clampCompanions(s.defaultMaxCompanions));
    await q`INSERT INTO settings (key, value) VALUES ('default_max_companions', ${v})
            ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
  }
  if (s.rsvpOpen !== undefined) {
    const v = s.rsvpOpen ? '1' : '0';
    await q`INSERT INTO settings (key, value) VALUES ('rsvp_open', ${v})
            ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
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
  const rows = (await sql()`SELECT code, label, max_companions, created_at FROM invites WHERE code = ${code}`) as {
    code: string;
    label: string;
    max_companions: number;
    created_at: string | Date;
  }[];
  const r = rows[0];
  return r ? { code: r.code, label: r.label, maxCompanions: r.max_companions, createdAt: iso(r.created_at) } : null;
}

export async function listInvites(): Promise<(Invite & { responded: boolean })[]> {
  await ensureSchema();
  const rows = (await sql()`
    SELECT i.code, i.label, i.max_companions, i.created_at,
           EXISTS (SELECT 1 FROM rsvps r WHERE r.invite_code = i.code) AS responded
    FROM invites i ORDER BY i.created_at DESC
  `) as { code: string; label: string; max_companions: number; created_at: string | Date; responded: boolean }[];
  return rows.map((r) => ({
    code: r.code,
    label: r.label,
    maxCompanions: r.max_companions,
    createdAt: iso(r.created_at),
    responded: r.responded,
  }));
}

/** Alfabeto sem caracteres ambíguos (0/o, 1/l/i). */
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function newInviteCode(len = 7): string {
  const bytes = randomBytes(len);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export async function createInvite(label: string, maxCompanions: number): Promise<Invite> {
  await ensureSchema();
  const cleanLabel = label.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (cleanLabel.length < 2) throw new Error('Informe um nome para o convite.');
  const max = clampCompanions(maxCompanions);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newInviteCode();
    const rows = (await sql()`
      INSERT INTO invites (code, label, max_companions) VALUES (${code}, ${cleanLabel}, ${max})
      ON CONFLICT (code) DO NOTHING RETURNING code, created_at
    `) as { code: string; created_at: string | Date }[];
    if (rows[0]) return { code, label: cleanLabel, maxCompanions: max, createdAt: iso(rows[0].created_at) };
  }
  throw new Error('Não foi possível gerar um código. Tente de novo.');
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

async function findByWhatsapp(whatsapp: string): Promise<RsvpRow | null> {
  const rows = (await sql()`SELECT * FROM rsvps WHERE whatsapp = ${whatsapp}`) as RsvpRow[];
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
  const byPhone = whatsapp ? await findByWhatsapp(whatsapp) : null;

  if (byToken && byPhone && byToken.id !== byPhone.id) {
    return {
      ok: false,
      status: 409,
      error: 'Esse WhatsApp já está em outra confirmação. Use o número da sua primeira resposta ou fale com a gente.',
      fields: { whatsapp: 'Esse número já foi usado em outra confirmação.' },
    };
  }
  const existing = byToken ?? byPhone;

  // O convite define quantos acompanhantes são permitidos.
  const requestedInvite = isInviteCodeFormat(payload.inviteCode) ? await getInvite(payload.inviteCode) : null;
  const inviteCode = requestedInvite?.code ?? existing?.invite_code ?? null;
  const invite = requestedInvite ?? (inviteCode ? await getInvite(inviteCode) : null);
  const maxCompanions = invite ? invite.maxCompanions : settings.defaultMaxCompanions;

  const fields = validateRsvp(payload, maxCompanions);
  if (Object.keys(fields).length > 0) {
    return { ok: false, status: 422, error: 'Confere os campos destacados, por favor.', fields };
  }

  const c = sanitizeRsvp(payload);
  const names = JSON.stringify(c.companionNames);
  const summary = summarizeGroup(c.attending, c.extraAdults, c.children);

  if (existing) {
    // Atualização por WhatsApp sem token: gera token novo (o antigo deixa de valer).
    const token = byToken ? existing.edit_token : newEditToken();
    await sql()`
      UPDATE rsvps SET
        edit_token = ${token}, invite_code = ${inviteCode}, full_name = ${c.fullName},
        whatsapp = ${c.whatsapp}, attending = ${c.attending}, extra_adults = ${c.extraAdults},
        children = ${c.children}, companion_names = ${names}::jsonb, message = ${c.message},
        consent_at = now(), updated_at = now()
      WHERE id = ${existing.id}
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
    // Corrida rara: duas submissões simultâneas com o mesmo WhatsApp.
    if ((err as { code?: string }).code === '23505') return saveRsvp({ ...payload, editToken: undefined });
    throw err;
  }
  return { ok: true, editToken: token, updated: false, attending: c.attending, summary };
}

/** Dados da própria confirmação (para pré-preencher a edição). */
export async function getOwnRsvp(token: string) {
  await ensureSchema();
  const row = await findByToken(token);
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
/* Admin                                                               */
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

export async function deleteRsvp(id: number): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) return;
  await ensureSchema();
  await sql()`DELETE FROM rsvps WHERE id = ${id}`;
}

