'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export const RSVP_TOKEN_KEY = 'cm_rsvp_token';
export const INVITE_CODE_KEY = 'cm_invite_code';
export const CLAIM_TOKENS_KEY = 'cm_gift_claims';

export interface GuestInvite {
  code: string;
  label: string;
  maxCompanions: number;
}

/** unknown = ainda carregando · pending = não respondeu · yes/no = já respondeu */
export type RsvpStatus = 'unknown' | 'pending' | 'yes' | 'no';

export interface PublicPixInfo {
  key: string;
  receiverName: string;
  city: string;
}

interface GuestContextValue {
  ready: boolean;
  rsvpOpen: boolean;
  maxCompanions: number;
  invite: GuestInvite | null;
  pix: PublicPixInfo | null;
  editToken: string | null;
  guestDisplayName: string | null;
  rsvpStatus: RsvpStatus;
  setRsvpStatus: (s: RsvpStatus) => void;
  setGuestRsvpName: (name: string) => void;
  saveEditToken: (token: string) => void;
  applyInviteCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
}

const GuestContext = createContext<GuestContextValue>({
  ready: false,
  rsvpOpen: true,
  maxCompanions: 0,
  invite: null,
  pix: null,
  editToken: null,
  guestDisplayName: null,
  rsvpStatus: 'unknown',
  setRsvpStatus: () => {},
  setGuestRsvpName: () => {},
  saveEditToken: () => {},
  applyInviteCode: async () => ({ ok: false }),
});

export function useGuest() {
  return useContext(GuestContext);
}

export const safeLocal = {
  get(k: string): string | null {
    try {
      return window.localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      window.localStorage.setItem(k, v);
    } catch {
      /* modo privado */
    }
  },
  remove(k: string) {
    try {
      window.localStorage.removeItem(k);
    } catch {
      /* modo privado */
    }
  },
};

export function GuestProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [rsvpOpen, setRsvpOpen] = useState(true);
  const [maxCompanions, setMaxCompanions] = useState(0);
  const [invite, setInvite] = useState<GuestInvite | null>(null);
  const [pix, setPix] = useState<PublicPixInfo | null>(null);
  const [editToken, setEditToken] = useState<string | null>(null);
  const [rsvpName, setRsvpName] = useState<string | null>(null);
  const [rsvpStatus, setRsvpStatus] = useState<RsvpStatus>('unknown');

  const loadConfig = useCallback(async (codeToUse: string) => {
    const clean = codeToUse.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const token = safeLocal.get(RSVP_TOKEN_KEY);
    const res = await fetch(`/api/config${clean ? `?convite=${encodeURIComponent(clean)}` : ''}`, {
      headers: token ? { 'x-edit-token': token } : undefined,
    });
    if (!res.ok) return null;
    const data = await res.json();
    setRsvpStatus(data.rsvp ? (data.rsvp.attending ? 'yes' : 'no') : 'pending');
    setRsvpOpen(Boolean(data.rsvpOpen ?? true));
    setMaxCompanions(Number(data.maxCompanions ?? 0));
    setPix(data.pix ?? null);
    if (data.invite) {
      setInvite(data.invite);
      safeLocal.set(INVITE_CODE_KEY, data.invite.code);
    } else if (clean) {
      setInvite(null);
    }
    return data;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const urlCode = new URLSearchParams(window.location.search).get('convite')?.trim().toLowerCase() ?? '';
    const storedCode = safeLocal.get(INVITE_CODE_KEY) ?? '';
    const storedToken = safeLocal.get(RSVP_TOKEN_KEY);
    if (storedToken) setEditToken(storedToken);

    const activeCode = urlCode || storedCode;

    (async () => {
      try {
        const data = await loadConfig(activeCode);
        if (!data && !cancelled) setRsvpStatus('pending');
      } catch {
        if (!cancelled) setRsvpStatus('pending');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadConfig]);

  const saveEditToken = useCallback((token: string) => {
    safeLocal.set(RSVP_TOKEN_KEY, token);
    setEditToken(token);
  }, []);

  const applyInviteCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; error?: string }> => {
      // Aceita tanto o código puro (ex: "abc1234") quanto o link colado inteiro!
      let clean = rawCode.trim().toLowerCase();
      try {
        if (clean.includes('convite=')) {
          clean = new URL(clean).searchParams.get('convite') ?? clean;
        } else if (clean.includes('/c/')) {
          clean = clean.split('/c/')[1]?.split(/[/?#]/)[0] ?? clean;
        }
      } catch {
        /* mantém string */
      }
      clean = clean.replace(/[^a-z0-9]/g, '');
      if (clean.length < 4) {
        return { ok: false, error: 'Confere o código do convite? Ele tem letras e números (ex.: k7m4p9x).' };
      }
      try {
        const data = await loadConfig(clean);
        if (!data?.invite) {
          return { ok: false, error: 'Não encontramos esse código de convite. Confere o link que enviamos no WhatsApp?' };
        }
        // Atualiza a URL suavemente sem recarregar a página
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set('convite', data.invite.code);
        window.history.replaceState({}, '', nextUrl.toString());
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erro de conexão ao validar o convite. Tente de novo!' };
      }
    },
    [loadConfig],
  );

  const guestDisplayName = invite?.label ?? rsvpName ?? null;

  return (
    <GuestContext.Provider
      value={{
        ready,
        rsvpOpen,
        maxCompanions,
        invite,
        pix,
        editToken,
        guestDisplayName,
        rsvpStatus,
        setRsvpStatus,
        setGuestRsvpName: setRsvpName,
        saveEditToken,
        applyInviteCode,
      }}
    >
      {children}
    </GuestContext.Provider>
  );
}

