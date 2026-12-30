/**
 * Modelos das mensagens de WhatsApp enviadas pelo painel.
 * {nome} = nome do convite · {link} = link pessoal (convite ou lista de presentes).
 * Os noivos podem editar no painel; vazio = usa o texto padrão abaixo.
 */

export type MessageKind = 'invite' | 'reminder' | 'gifts';

export const MESSAGE_LABELS: Record<MessageKind, string> = {
  invite: 'Convite',
  reminder: 'Lembrete de confirmação',
  gifts: 'Lista de presentes',
};

export const DEFAULT_MESSAGES: Record<MessageKind, string> = {
  invite:
    'Oi, {nome}! 💌 Preparamos nosso site e convite de casamento com muito carinho pra você.\n\n' +
    'Encontramos essa forma de tornar o nosso casamento possível. Sabemos que é um formato diferente, mas gostaríamos muito da sua presença!\n\n' +
    'No seu link especial estão todos os detalhes, e é por lá que você confirma sua presença (leva menos de 1 minuto):\n{link}',
  reminder:
    'Oi, {nome}! Passando pra lembrar de confirmar sua presença no nosso casamento, no dia 27/02. 💛\n\n' +
    'É rapidinho, leva menos de 1 minuto, e ajuda muito a gente a organizar os lugares no restaurante:\n{link}\n\n' +
    'Se não puder ir, pode responder por lá também, tá tudo bem!',
  gifts:
    'Oi, {nome}! 💛 Muita gente perguntou sobre presentes, então reunimos algumas ideias numa lista, só pra ninguém dar presente repetido.\n\n' +
    'De coração: não é obrigatório. O que a gente mais quer é você com a gente nesse dia, e ninguém precisa se sentir mal por não dar presente.\n\n' +
    'Se quiser dar uma olhada, é só abrir:\n{link}\n\n' +
    'Com carinho, Michael e Camila',
};

export function fillMessage(template: string, vars: { nome: string; link: string }): string {
  return template.replaceAll('{nome}', vars.nome).replaceAll('{link}', vars.link);
}

/** Versão sem nome (lista de transmissão): "Oi, {nome}! 💛" → "Oi! 💛" */
export function genericMessage(template: string, link: string): string {
  return template.replace(/,?[ \t]*\{nome\}/g, '').replaceAll('{link}', link);
}

/** Link do WhatsApp com a mensagem pronta. Sem telefone, o WhatsApp pede para escolher o contato. */
export function whatsappHref(phone: string | null, text: string): string {
  const base = phone ? `https://wa.me/${phone.replace(/\D/g, '')}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(text)}`;
}
