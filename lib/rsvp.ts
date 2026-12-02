/**
 * Regras compartilhadas entre o site (cliente) e a API (servidor).
 * ➜ Para mudar os valores do Jantar, edite apenas PRICING.
 * Este arquivo não pode importar nada específico de servidor.
 */

export const PRICING = {
  /** Valor por adulto, em reais */
  adult: 250,
  /** Valor por criança, em reais (50% do adulto) */
  child: 125,
} as const;

/** Teto absoluto de acompanhantes por confirmação (proteção contra abuso). */
export const HARD_MAX_COMPANIONS = 12;

export interface RsvpPayload {
  fullName: string;
  whatsapp?: string;
  attending: boolean;
  /** Acompanhantes adultos (além do próprio convidado) */
  extraAdults: number;
  children: number;
  companionNames: string[];
  message?: string;
  inviteCode?: string;
  /** Token de edição de uma confirmação anterior (salvo no aparelho) */
  editToken?: string;
  consent?: boolean;
}

export interface GroupSummary {
  adults: number;
  children: number;
  total: number;
  estimatedTotal: number;
}

export function summarizeGroup(attending: boolean, extraAdults: number, children: number): GroupSummary {
  if (!attending) return { adults: 0, children: 0, total: 0, estimatedTotal: 0 };
  const adults = 1 + Math.max(0, Math.floor(extraAdults) || 0);
  const kids = Math.max(0, Math.floor(children) || 0);
  return {
    adults,
    children: kids,
    total: adults + kids,
    estimatedTotal: adults * PRICING.adult + kids * PRICING.child,
  };
}

export function formatBRL(value: number): string {
  return 'R$ ' + value.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
}

/** Mantém apenas dígitos. Adiciona 55 a números brasileiros sem DDI. */
export function normalizeWhatsapp(raw?: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function isValidWhatsapp(raw?: string): boolean {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return true; // Campo opcional no formulário
  const n = normalizeWhatsapp(trimmed);
  return n.length >= 12 && n.length <= 15;
}

/** Máscara amigável enquanto a pessoa digita: (11) 91234-5678 */
export function maskWhatsapp(raw: string): string {
  const d = String(raw ?? '').replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export type ValidationField = 'fullName' | 'whatsapp' | 'companions' | 'companionNames' | 'message';
export type ValidationErrors = Partial<Record<ValidationField, string>>;

export function validateRsvp(p: RsvpPayload, maxCompanions: number): ValidationErrors {
  const errors: ValidationErrors = {};
  const name = String(p.fullName ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 3 || name.length > 120 || !name.includes(' ')) {
    errors.fullName = 'Por favor, informe seu nome e sobrenome.';
  }
  if (p.whatsapp && p.whatsapp.trim().length > 0 && !isValidWhatsapp(p.whatsapp)) {
    errors.whatsapp = 'Confere o número? Use DDD + número, ex.: (11) 91234-5678.';
  }
  if (p.message && String(p.message).length > 500) {
    errors.message = 'Observação de até 500 caracteres.';
  }
  if (p.attending) {
    const extra = Number(p.extraAdults);
    const kids = Number(p.children);
    const limit = Math.min(maxCompanions, HARD_MAX_COMPANIONS);
    if (!Number.isInteger(extra) || !Number.isInteger(kids) || extra < 0 || kids < 0) {
      errors.companions = 'Quantidade inválida.';
    } else if (extra + kids > limit) {
      errors.companions =
        limit === 0
          ? 'Este convite é individual. Qualquer dúvida, fale com a gente!'
          : `Este convite permite incluir até ${limit} acompanhante${limit > 1 ? 's' : ''}.`;
    } else {
      const needed = extra + kids;
      const names = Array.isArray(p.companionNames) ? p.companionNames : [];
      const ok =
        names.length >= needed &&
        names.slice(0, needed).every((n) => typeof n === 'string' && n.trim().length >= 2 && n.length <= 120);
      if (!ok) errors.companionNames = 'Informe o nome de cada acompanhante incluído.';
    }
  }
  return errors;
}

/** Limpa e normaliza o payload antes de salvar. */
export function sanitizeRsvp(p: RsvpPayload) {
  const attending = p.attending === true;
  const extraAdults = attending ? Math.max(0, Math.floor(Number(p.extraAdults)) || 0) : 0;
  const children = attending ? Math.max(0, Math.floor(Number(p.children)) || 0) : 0;
  const companionNames = attending
    ? (Array.isArray(p.companionNames) ? p.companionNames : [])
      .slice(0, extraAdults + children)
      .map((n) => String(n).trim().replace(/\s+/g, ' ').slice(0, 120))
    : [];
  return {
    fullName: String(p.fullName ?? '').trim().replace(/\s+/g, ' ').slice(0, 120),
    whatsapp: normalizeWhatsapp(p.whatsapp),
    attending,
    extraAdults,
    children,
    companionNames,
    message: p.message ? String(p.message).trim().slice(0, 500) : null,
  };
}
