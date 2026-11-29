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

/** Normaliza chaves de telefone brasileiras caso faltem o +55, mantendo CPF/CNPJ/e-mail/EVP intactos. */
export function normalizePixKey(raw: string): string {
  const k = raw.trim();
  if (!k) return '';
  // E-mail ou chave aleatória UUID
  if (k.includes('@') || /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-/.test(k)) return k;
  // Se já começa com + (telefone internacional/BR)
  if (k.startsWith('+')) return '+' + k.replace(/\D/g, '');
  // Apenas dígitos/pontuação: pode ser CPF (11), CNPJ (14) ou telefone
  const digits = k.replace(/\D/g, '');
  if (digits.length === 11 || digits.length === 14) {
    // Se tiver parênteses tipo (11) 91234-5678, é celular! Caso contrário, CPF/CNPJ puro
    if (k.includes('(')) return `+55${digits}`;
    return digits;
  }
  if (digits.length === 10 || (digits.length >= 12 && digits.length <= 13 && digits.startsWith('55'))) {
    return digits.startsWith('55') ? `+${digits}` : `+55${digits}`;
  }
  return k;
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

