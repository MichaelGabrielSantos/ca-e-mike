import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { createHash } from 'node:crypto';

export class DbNotConfiguredError extends Error {
  constructor() {
    super('DATABASE_URL não configurada.');
  }
}

let client: NeonQueryFunction<false, false> | null = null;

function resolveDbUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL;
}

export function isDbConfigured(): boolean {
  return Boolean(resolveDbUrl());
}

export function sql(): NeonQueryFunction<false, false> {
  const url = resolveDbUrl();
  if (!url) throw new DbNotConfiguredError();
  client ??= neon(url);
  return client;
}

let schemaReady: Promise<void> | null = null;

/** Cria e atualiza as tabelas se ainda não existirem (idempotente, roda uma vez por instância). */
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
    phone          text,
    max_companions integer NOT NULL DEFAULT 0,
    created_at     timestamptz NOT NULL DEFAULT now()
  )`;
  await q`ALTER TABLE invites ADD COLUMN IF NOT EXISTS phone text`;
  // Central de envios: quando cada mensagem foi enviada pelo WhatsApp
  await q`ALTER TABLE invites ADD COLUMN IF NOT EXISTS invite_sent_at timestamptz`;
  await q`ALTER TABLE invites ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz`;
  await q`ALTER TABLE invites ADD COLUMN IF NOT EXISTS gifts_sent_at timestamptz`;

  await q`CREATE TABLE IF NOT EXISTS rsvps (
    id              serial PRIMARY KEY,
    edit_token      text NOT NULL UNIQUE,
    invite_code     text REFERENCES invites(code) ON DELETE SET NULL,
    full_name       text NOT NULL,
    whatsapp        text NOT NULL,
    attending       boolean NOT NULL,
    extra_adults    integer NOT NULL DEFAULT 0,
    children        integer NOT NULL DEFAULT 0,
    companion_names jsonb NOT NULL DEFAULT '[]'::jsonb,
    message         text,
    consent_at      timestamptz NOT NULL,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
  )`;
  await q`ALTER TABLE rsvps DROP CONSTRAINT IF EXISTS rsvps_whatsapp_key`;
  await q`CREATE INDEX IF NOT EXISTS rsvps_whatsapp_idx ON rsvps (whatsapp)`;

  await q`CREATE TABLE IF NOT EXISTS gifts (
    id              serial PRIMARY KEY,
    title           text NOT NULL,
    description     text,
    kind            text NOT NULL DEFAULT 'quota',
    price_cents     integer NOT NULL DEFAULT 5000,
    total_slots     integer NOT NULL DEFAULT 1,
    product_url     text,
    image_url       text,
    emoji           text,
    active          boolean NOT NULL DEFAULT true,
    sort_order      integer NOT NULL DEFAULT 0,
    created_at      timestamptz NOT NULL DEFAULT now()
  )`;
  await q`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS image_url text`;
  // Valor total digitado pelos noivos para presentes divididos em cotas (ex.: R$ 1.000 em 10 cotas)
  await q`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS target_cents integer`;
  // Vários links de loja por presente: [{ label, url }]. Itens antigos herdam o product_url.
  await q`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS store_links jsonb NOT NULL DEFAULT '[]'::jsonb`;
  await q`UPDATE gifts SET store_links = jsonb_build_array(jsonb_build_object('label', '', 'url', product_url))
          WHERE product_url IS NOT NULL AND store_links = '[]'::jsonb`;

  await q`CREATE TABLE IF NOT EXISTS gift_claims (
    id              serial PRIMARY KEY,
    claim_token     text NOT NULL UNIQUE,
    gift_id         integer REFERENCES gifts(id) ON DELETE CASCADE,
    invite_code     text REFERENCES invites(code) ON DELETE SET NULL,
    guest_name      text NOT NULL,
    quantity        integer NOT NULL DEFAULT 1,
    amount_cents    integer NOT NULL DEFAULT 0,
    note            text,
    created_at      timestamptz NOT NULL DEFAULT now()
  )`;
  // Em presentes híbridos: 'quota' (ajudou com cotas) ou 'full' (vai comprar o item inteiro)
  await q`ALTER TABLE gift_claims ADD COLUMN IF NOT EXISTS mode text`;
  // Reserva de produto: vale por HOLD_HOURS até a pessoa confirmar "já comprei" (confirmed_at).
  // Na primeira vez que a coluna é criada, registros antigos contam como confirmados (não expiram de repente).
  const hasConfirmed = (await q`
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'gift_claims' AND column_name = 'confirmed_at'
  `) as unknown[];
  if (hasConfirmed.length === 0) {
    await q`ALTER TABLE gift_claims ADD COLUMN IF NOT EXISTS confirmed_at timestamptz`;
    await q`UPDATE gift_claims SET confirmed_at = created_at WHERE confirmed_at IS NULL`;
  }
  // Reserva ativa = confirmada OU hold_until no futuro (loja: 48h; cartão: 1h esperando o pagamento).
  // Na primeira vez, reservas pendentes antigas ganham o prazo de 48h que já valia para elas.
  const hasHold = (await q`
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'gift_claims' AND column_name = 'hold_until'
  `) as unknown[];
  if (hasHold.length === 0) {
    await q`ALTER TABLE gift_claims ADD COLUMN IF NOT EXISTS hold_until timestamptz`;
    await q`UPDATE gift_claims SET hold_until = created_at + interval '48 hours'
            WHERE confirmed_at IS NULL AND hold_until IS NULL`;
  }
  // 'pix' | 'card' (cotas e Pix livre); payment_ref = id do pagamento no Mercado Pago
  await q`ALTER TABLE gift_claims ADD COLUMN IF NOT EXISTS payment_method text`;
  await q`ALTER TABLE gift_claims ADD COLUMN IF NOT EXISTS payment_ref text`;
  // Presente que o convidado encontrou por conta própria (fora da lista)
  await q`ALTER TABLE gift_claims ADD COLUMN IF NOT EXISTS custom_title text`;
  await q`ALTER TABLE gift_claims ADD COLUMN IF NOT EXISTS custom_url text`;
  await q`CREATE INDEX IF NOT EXISTS gift_claims_gift_idx ON gift_claims (gift_id)`;
  await q`CREATE INDEX IF NOT EXISTS gift_claims_invite_idx ON gift_claims (invite_code)`;

  await q`CREATE TABLE IF NOT EXISTS rate_events (
    id     serial PRIMARY KEY,
    bucket text NOT NULL,
    key    text NOT NULL,
    at     timestamptz NOT NULL DEFAULT now()
  )`;
  await q`CREATE INDEX IF NOT EXISTS rate_events_lookup ON rate_events (bucket, key, at)`;

  await q`INSERT INTO settings (key, value) VALUES
    ('default_max_companions', '0'),
    ('rsvp_open', '1'),
    ('pix_key', ''),
    ('pix_receiver_name', 'Michael e Camila'),
    ('pix_city', 'Sao Paulo'),
    ('delivery_address', '')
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
  await ensureSchema(); // garante a tabela rate_events mesmo se esta for a primeira requisição da instância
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
