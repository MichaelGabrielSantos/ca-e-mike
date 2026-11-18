import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { createHash } from 'node:crypto';

export class DbNotConfiguredError extends Error {
  constructor() {
    super('DATABASE_URL não configurada.');
  }
}

let client: NeonQueryFunction<false, false> | null = null;

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function sql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new DbNotConfiguredError();
  client ??= neon(url);
  return client;
}

let schemaReady: Promise<void> | null = null;

/** Cria as tabelas se ainda não existirem (idempotente, roda uma vez por instância). */
export function ensureSchema(): Promise<void> {
  schemaReady ??= createSchema().catch((err) => {
    schemaReady = null;
    throw err;
  });
  return schemaReady;
}

async function createSchema(): Promise<void> {
  const q = sql();
  await q`CREATE TABLE IF NOT EXISTS settings (
    key   text PRIMARY KEY,
    value text NOT NULL
  )`;
  await q`CREATE TABLE IF NOT EXISTS invites (
    code           text PRIMARY KEY,
    label          text NOT NULL,
    max_companions integer NOT NULL DEFAULT 0,
    created_at     timestamptz NOT NULL DEFAULT now()
  )`;
  await q`CREATE TABLE IF NOT EXISTS rsvps (
    id              serial PRIMARY KEY,
    edit_token      text NOT NULL UNIQUE,
    invite_code     text REFERENCES invites(code) ON DELETE SET NULL,
    full_name       text NOT NULL,
    whatsapp        text NOT NULL UNIQUE,
    attending       boolean NOT NULL,
    extra_adults    integer NOT NULL DEFAULT 0,
    children        integer NOT NULL DEFAULT 0,
    companion_names jsonb NOT NULL DEFAULT '[]'::jsonb,
    message         text,
    consent_at      timestamptz NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
  )`;
  await q`CREATE TABLE IF NOT EXISTS rate_events (
    id     serial PRIMARY KEY,
    bucket text NOT NULL,
    key    text NOT NULL,
    at     timestamptz NOT NULL DEFAULT now()
  )`;
  await q`CREATE INDEX IF NOT EXISTS rate_events_lookup ON rate_events (bucket, key, at)`;
  await q`INSERT INTO settings (key, value) VALUES
    ('default_max_companions', '1'),
    ('rsvp_open', '1')
    ON CONFLICT (key) DO NOTHING`;
}

/** Hash do IP: nunca guardamos o IP em texto puro (LGPD). */
export function hashKey(value: string): string {
  return createHash('sha256')
    .update(`${process.env.SESSION_SECRET ?? 'cm'}:${value}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Rate limit persistente (funciona entre instâncias serverless).
 * Retorna true se a ação pode prosseguir.
 */
export async function rateLimit(bucket: string, rawKey: string, max: number, windowSeconds: number): Promise<boolean> {
  const q = sql();
  const key = hashKey(rawKey);
  const rows = (await q`
    SELECT count(*)::int AS n FROM rate_events
    WHERE bucket = ${bucket} AND key = ${key}
      AND at > now() - make_interval(secs => ${windowSeconds})
  `) as { n: number }[];
  if ((rows[0]?.n ?? 0) >= max) return false;
  await q`INSERT INTO rate_events (bucket, key) VALUES (${bucket}, ${key})`;
  if (Math.random() < 0.05) {
    await q`DELETE FROM rate_events WHERE at < now() - interval '1 day'`;
  }
  return true;
}

export async function clearRateLimit(bucket: string, rawKey: string): Promise<void> {
  await sql()`DELETE FROM rate_events WHERE bucket = ${bucket} AND key = ${hashKey(rawKey)}`;
}

