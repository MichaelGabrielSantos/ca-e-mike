import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { ensureSchema, sql } from './db';

/**
 * Access Token do Mercado Pago colado no painel.
 * Fica no banco criptografado (AES-256-GCM com chave derivada do SESSION_SECRET):
 * um dump do banco sozinho não revela o token. Nunca é devolvido ao navegador.
 */

const KEY_TOKEN = 'mp_token';
const KEY_ACCOUNT = 'mp_account';

function key(): Buffer {
  const secret = process.env.SESSION_SECRET ?? '';
  if (secret.length < 16) throw new Error('SESSION_SECRET não configurado.');
  return createHash('sha256').update(`mercadopago-token:${secret}`).digest();
}

function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return `v1:${Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64')}`;
}

function decrypt(stored: string): string | null {
  try {
    if (!stored.startsWith('v1:')) return null;
    const raw = Buffer.from(stored.slice(3), 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export interface StoredMpToken {
  token: string | null;
  /** Salvo, mas não dá para ler (o SESSION_SECRET mudou) */
  unreadable: boolean;
  account: string;
}

export async function readMercadoPagoToken(): Promise<StoredMpToken> {
  await ensureSchema();
  const rows = (await sql()`SELECT key, value FROM settings WHERE key IN (${KEY_TOKEN}, ${KEY_ACCOUNT})`) as {
    key: string;
    value: string;
  }[];
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  if (!map[KEY_TOKEN]) return { token: null, unreadable: false, account: '' };
  const token = decrypt(map[KEY_TOKEN]);
  return { token, unreadable: token === null, account: map[KEY_ACCOUNT] ?? '' };
}

export async function saveMercadoPagoToken(token: string, account: string): Promise<void> {
  await ensureSchema();
  const enc = encrypt(token);
  await sql()`INSERT INTO settings (key, value) VALUES (${KEY_TOKEN}, ${enc})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  await sql()`INSERT INTO settings (key, value) VALUES (${KEY_ACCOUNT}, ${account.slice(0, 200)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
}

export async function clearMercadoPagoToken(): Promise<void> {
  await ensureSchema();
  await sql()`DELETE FROM settings WHERE key IN (${KEY_TOKEN}, ${KEY_ACCOUNT})`;
}
