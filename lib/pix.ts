/**
 * Gerador leve de payload Pix "Copia e Cola" (Padrão BR Code / EMV® QRCPS-MPM do Banco Central).
 * Zero dependências externas; funciona no servidor e no cliente.
 */

function stripAccents(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 /\-.]/g, '')
    .trim();
}

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Valida os dígitos verificadores de um CPF (11 dígitos). */
export function isValidCpf(digits: string): boolean {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(digits[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(digits[9]) && calc(10) === Number(digits[10]);
}

/** Valida os dígitos verificadores de um CNPJ (14 dígitos). */
export function isValidCnpj(digits: string): boolean {
  if (!/^\d{14}$/.test(digits) || /^(\d)\1{13}$/.test(digits)) return false;
  const calc = (len: number) => {
    const weights = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(digits[i]) * weights[i];
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(digits[12]) && calc(13) === Number(digits[13]);
}

export type PixKeyType = 'email' | 'evp' | 'phone' | 'cpf' | 'cnpj' | 'unknown';

const EVP_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Identifica e normaliza a chave Pix no formato exigido pelo BR Code:
 * - e-mail: minúsculo; chave aleatória: minúscula
 * - celular: +55DDDNUMERO
 * - CPF/CNPJ: só dígitos
 * Um número de 11 dígitos sem formatação é ambíguo (CPF ou celular com DDD):
 * vale CPF se os dígitos verificadores baterem, senão celular.
 */
export function classifyPixKey(raw: string): { key: string; type: PixKeyType } {
  const k = raw.trim();
  if (!k) return { key: '', type: 'unknown' };
  if (k.includes('@')) return { key: k.toLowerCase(), type: 'email' };
  if (EVP_RE.test(k)) return { key: k.toLowerCase(), type: 'evp' };

  const digits = k.replace(/\D/g, '');
  const looksLikePhone = k.startsWith('+') || k.includes('(');

  if (k.startsWith('+')) {
    return { key: `+${digits}`, type: 'phone' };
  }
  if (digits.length === 14 && !looksLikePhone && isValidCnpj(digits)) {
    return { key: digits, type: 'cnpj' };
  }
  if (digits.length === 11 && !looksLikePhone && isValidCpf(digits)) {
    return { key: digits, type: 'cpf' };
  }
  // Celular/fixo com DDD (10 ou 11 dígitos) ou já com 55 na frente (12 ou 13 dígitos)
  if (digits.length === 10 || digits.length === 11) {
    return { key: `+55${digits}`, type: 'phone' };
  }
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    return { key: `+${digits}`, type: 'phone' };
  }
  return { key: k, type: 'unknown' };
}

export function normalizePixKey(raw: string): string {
  return classifyPixKey(raw).key;
}

export function describePixKey(raw: string): string {
  const { key, type } = classifyPixKey(raw);
  switch (type) {
    case 'email':
      return `e-mail (${key})`;
    case 'evp':
      return 'chave aleatória';
    case 'phone':
      return `celular (${key})`;
    case 'cpf':
      return 'CPF';
    case 'cnpj':
      return 'CNPJ';
    default:
      return 'formato não reconhecido — confira a chave';
  }
}

export interface PixPayloadInput {
  pixKey: string;
  receiverName?: string;
  city?: string;
  /** Valor em reais (ex: 50 ou 150.5). Se omitido ou <= 0, gera Pix de valor livre! */
  amount?: number;
  /** Identificador curto opcional (até 25 caracteres alfanuméricos) */
  txid?: string;
  description?: string;
}

export function buildPixCopyPaste(input: PixPayloadInput): string {
  const key = normalizePixKey(input.pixKey);
  if (!key) return '';

  const name = stripAccents(input.receiverName || 'Michael e Camila').slice(0, 25) || 'Noivos';
  const city = stripAccents(input.city || 'Brasil').slice(0, 15) || 'Brasil';
  const txid = (input.txid ?? '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 25) || '***';
  const desc = input.description ? stripAccents(input.description).slice(0, 40) : '';

  const gui = tlv('00', 'br.gov.bcb.pix');
  const keyField = tlv('01', key);
  const descField = desc ? tlv('02', desc) : '';
  const merchantAccount = tlv('26', `${gui}${keyField}${descField}`);

  const amountField =
    typeof input.amount === 'number' && Number.isFinite(input.amount) && input.amount > 0
      ? tlv('54', input.amount.toFixed(2))
      : '';

  const additionalData = tlv('62', tlv('05', txid));

  const body =
    tlv('00', '01') + // Payload Format Indicator
    merchantAccount +
    tlv('52', '0000') + // Merchant Category Code
    tlv('53', '986') + // BRL
    amountField +
    tlv('58', 'BR') +
    tlv('59', name) +
    tlv('60', city) +
    additionalData +
    '6304'; // CRC16 header

  return body + crc16Ccitt(body);
}

