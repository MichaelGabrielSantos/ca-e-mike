import { cookies, headers } from 'next/headers';
import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken, safeEqual, verifySessionToken } from './session';

export function adminConfig() {
  const password = process.env.ADMIN_PASSWORD ?? '';
  const secret = process.env.SESSION_SECRET ?? '';
  return {
    password,
    secret,
    configured: password.length >= 8 && secret.length >= 16,
  };
}

export async function isAdmin(): Promise<boolean> {
  const { secret, configured } = adminConfig();
  if (!configured) return false;
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value, secret);
}

export function checkPassword(input: string): boolean {
  const { password, configured } = adminConfig();
  return configured && safeEqual(input, password);
}

export async function startSession(): Promise<void> {
  const { secret } = adminConfig();
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
}

