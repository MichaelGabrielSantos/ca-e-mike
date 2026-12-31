# Ca & Mike — Site Convite de Casamento

Site convite digital desenvolvido em **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS v4**, sob o conceito **"Childhood nostalgia meets modern wedding"**.

## Estrutura do Projeto

- [`content/wedding.ts`](file:///c:/dev/Ecomforge/ca-e-mike/content/wedding.ts): **Arquivo único de conteúdo**. Edite textos, data, horário, restaurante, fotos da história e itens da lista de presentes diretamente aqui.
- [`lib/rsvp.ts`](file:///c:/dev/Ecomforge/ca-e-mike/lib/rsvp.ts): Valores da comemoração (`PRICING`: Adulto `R$ 250` e Criança `R$ 125`), cálculo do resumo do grupo e regras de validação.
- [`public/photos/save-the-date.webp`](file:///c:/dev/Ecomforge/ca-e-mike/public/photos/save-the-date.webp): Arte principal otimizada a partir de `backg.png`.
- [`app/page.tsx`](file:///c:/dev/Ecomforge/ca-e-mike/app/page.tsx): Página principal pré-renderizada estaticamente (SSG) com as seções do convite:
  1. **Hero / Save the Date** (`components/sections/Hero.tsx`)
  2. **Nossa História** (`components/sections/OurStory.tsx`)
  3. **O Grande Dia** (`components/sections/BigDay.tsx`)
  4. **Informações Importantes** (`components/sections/ImportantInfo.tsx`)
  5. **Confirmação de Presença — RSVP** (`components/sections/Rsvp.tsx` + `components/rsvp/RsvpForm.tsx`)
- [`app/presentes/page.tsx`](app/presentes/page.tsx): **Lista de Presentes em página separada** (`/presentes`), fora do site principal (sem link no menu, `noindex`). Envie o link só para quem pedir; `/presentes?convite=codigo` já identifica o convidado. Usa `components/sections/Gifts.tsx` + `components/gifts/GiftRegistry.tsx`.
- [`app/admin/page.tsx`](file:///c:/dev/Ecomforge/ca-e-mike/app/admin/page.tsx): Painel administrativo protegido (`/admin`) com:
  - **Convites individuais personalizados (`/c/codigo`):** mostra o nome da pessoa no Hero, no cartão do Grande Dia, no bilhete de Informações Importantes e no RSVP, além de acompanhar em tempo real quem já respondeu e permitir enviar o link direto pelo WhatsApp.
  - **Gestão da Lista de Presentes & Chave Pix:** três tipos de presente:
    - **Cotas via Pix** (itens bem-humorados, com Pix Copia e Cola automático);
    - **Produto por link de loja** — até 6 lojas por produto; sai da lista quando todas as unidades são reservadas, para ninguém comprar repetido;
    - **Produto caro: Cotas + Lojas** — o convidado ajuda com cotas *ou* compra inteiro (mesmo que já existam cotas). Quando alguém marca a compra inteira, ou as cotas completam, o item sai da lista do site.
    - Pix simbólico de valor livre.
  - **Reserva com confirmação:** quem marca um produto (ou "comprar inteiro") segura o item por 48h e recebe o endereço. Depois de comprar, toca em "Já comprei" (no mesmo aparelho ou pelo link de confirmação `/presentes?reserva=...`). Sem confirmação em 48h, a reserva expira e o item volta para a lista. No admin dá para ver o status e "Marcar comprado". Prazo em `HOLD_HOURS` (`lib/repo.ts`).
  - **Endereço de entrega:** configurado no admin e mostrado só para quem reservou algo para comprar na loja (não fica público no site).
  - **Métricas de RSVP e exportação para CSV.**

---

## Como Publicar na Vercel (Passo a Passo)

1. **Suba o repositório para o GitHub** e importe o projeto na [Vercel](https://vercel.com/new).
2. **Conecte o banco de dados (Neon Postgres):**
   - No painel do projeto na Vercel, acesse **Storage → Create Database → Neon Postgres**.
   - A Vercel injetará a variável `DATABASE_URL` automaticamente.
3. **Configure as variáveis de ambiente do painel `/admin`** em **Settings → Environment Variables**:
   - `ADMIN_PASSWORD`: senha de acesso ao painel `/admin` (mínimo de 8 caracteres).
   - `SESSION_SECRET`: chave aleatória longa (mínimo de 16 caracteres) para assinar o cookie de sessão.
   - `NEXT_PUBLIC_SITE_URL`: URL final do site (ex.: `https://ca-e-mike.vercel.app`).
   - `MP_ACCESS_TOKEN` (opcional): alternativa ao campo do painel para ligar o cartão (Mercado Pago). O mais simples é colar o token em `/admin` → **Cartão**.
4. **Faça o deploy!** As tabelas do banco são criadas automaticamente na primeira requisição (ou executando `npm run db:setup`).

---

## Rodando Localmente

```bash
# 1. Copie o arquivo de variáveis de exemplo
cp .env.example .env.local

# 2. Preencha DATABASE_URL, ADMIN_PASSWORD e SESSION_SECRET em .env.local

# 3. Inicie o servidor de desenvolvimento
npm run dev
```

### Scripts Disponíveis

- `npm run dev`: inicia o servidor Next.js em modo de desenvolvimento.
- `npm run build`: verifica tipos e gera o build otimizado de produção.
- `npm test`: executa a suíte de testes automatizados (`node:test`).
- `npm run typecheck`: valida a tipagem TypeScript sem emitir arquivos.
- `npm run db:setup`: cria/atualiza as tabelas no banco Postgres configurado em `DATABASE_URL`.

---

## Lista de presentes e envios

- **`/presentes`** não aparece no site principal: é enviada só para quem pede (o link leva o código do convite, então a pessoa nem precisa digitar o nome).
- **Painel `/admin` → Envios:** fila de WhatsApp por campanha (convite, lembrete para quem não respondeu, lista de presentes). Tocar em *Enviar no WhatsApp* abre a conversa com a mensagem pronta, marca como enviado e passa para o próximo. O envio é um por um de propósito: disparo automático exige a API oficial do WhatsApp (paga, com aprovação da Meta) ou robôs não oficiais (risco de banir o número).
- **Painel `/admin` → Presentes:** *Dividir em cotas* (valor total ÷ número de cotas, com link de loja opcional para quem quiser dar inteiro), *Cota livre* (valor fixo, sem limite) ou *Só na loja*. Item completo some da lista.

### Cartão de crédito (Mercado Pago)

1. Em [mercadopago.com.br/developers](https://www.mercadopago.com.br/developers/panel/app) → **Suas integrações → Criar aplicação** (Checkout Pro), abra **Credenciais de produção** (ative na primeira vez) e copie o **Access Token** (`APP_USR-…`).
2. Cole em `/admin` → **💳 Cartão** e salve. O token é conferido na hora com o Mercado Pago e fica criptografado no banco (chave derivada do `SESSION_SECRET`); não precisa de novo deploy.
3. Faça um pagamento real de teste com valor baixo (mínimo de R$ 5) e confira no painel se aparece como *Cartão aprovado*.
4. Depois do casamento, use **Desligar cartão** (apaga o token) e, se quiser, apague a aplicação no Mercado Pago.

Como funciona: a cota escolhida fica reservada por 60 min enquanto a pessoa paga; a confirmação chega pelo webhook `/api/payments/mercadopago` (só funciona em `https`) e pela volta do checkout. O status é sempre conferido direto na API do Mercado Pago, nunca pelo que o navegador informa. Estorno ou chargeback desfazem a confirmação. A taxa do cartão (e dos parcelamentos) é descontada de vocês: confira os valores atuais no painel do Mercado Pago.

