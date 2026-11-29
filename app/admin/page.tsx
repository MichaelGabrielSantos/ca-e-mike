import type { Metadata } from 'next';
import { isAdmin, adminConfig } from '@/lib/auth';
import { isDbConfigured } from '@/lib/db';
import {
  computeStats,
  getSettings,
  listAllGiftsAdmin,
  listGiftClaimsAdmin,
  listInvites,
  listRsvps,
} from '@/lib/repo';
import { formatBRL } from '@/lib/rsvp';
import { wedding } from '@/content/wedding';
import { LoginForm } from './LoginForm';
import { RsvpTable } from './RsvpTable';
import { SettingsForm, InviteManager } from './Manage';
import { GiftAdminManager } from './GiftAdmin';
import { logoutAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: `Painel · ${wedding.couple.signature}`,
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  if (!isDbConfigured() || !adminConfig().configured) return <SetupNeeded db={isDbConfigured()} auth={adminConfig().configured} />;
  if (!(await isAdmin())) return <LoginForm />;

  const [rsvps, invites, settings, gifts, giftClaims] = await Promise.all([
    listRsvps(),
    listInvites(),
    getSettings(),
    listAllGiftsAdmin(),
    listGiftClaimsAdmin(),
  ]);
  const stats = computeStats(rsvps);

  const cards = [
    { label: 'Confirmados', value: stats.confirmed, hint: 'respostas "sim"' },
    { label: 'Não vão', value: stats.declined, hint: 'respostas "não"' },
    { label: 'Adultos', value: stats.adults, hint: 'incluindo quem respondeu' },
    { label: 'Crianças', value: stats.children },
    { label: 'Acompanhantes', value: stats.companions, hint: 'adultos + crianças extras' },
    { label: 'Participantes', value: stats.participants, hint: 'estimativa total' },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-hand text-3xl text-brick">{wedding.couple.signature}</p>
          <h1 className="font-serif text-4xl text-ink">Painel do Casamento</h1>
        </div>
        <div className="flex items-center gap-2">
          <a href="/" target="_blank" rel="noopener noreferrer" className="btn-ghost text-sm">
            Ver site ↗
          </a>
          <a href="/admin/export" className="btn-ghost text-sm">
            Exportar CSV
          </a>
          <form action={logoutAction}>
            <button className="btn-ghost text-sm text-ink/60">Sair</button>
          </form>
        </div>
      </header>

      <section className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Resumo">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl bg-[#fdf8f1] p-4 shadow-xs ring-1 ring-ink/5">
            <p className="text-xs font-bold tracking-wider text-ink/55 uppercase">{c.label}</p>
            <p className="mt-1 font-serif text-4xl text-ink tabular-nums">{c.value}</p>
            {c.hint && <p className="mt-0.5 text-xs text-ink/45">{c.hint}</p>}
          </div>
        ))}
      </section>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-brick px-5 py-4 text-cream">
        <p className="text-sm font-semibold tracking-wide uppercase opacity-90">Valor estimado da comemoração</p>
        <p className="font-serif text-3xl tabular-nums">{formatBRL(stats.estimatedTotal)}</p>
      </div>

      {/* Convites Individuais + Configurações/Pix */}
      <section className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.7fr] lg:items-start">
        <SettingsForm settings={settings} />
        <InviteManager invites={invites} />
      </section>

      {/* Respostas detalhadas */}
      <section className="mt-12">
        <h2 className="font-serif text-2xl text-ink">
          Respostas de Presença <span className="text-ink/40">({stats.responses})</span>
        </h2>
        <RsvpTable rsvps={rsvps} />
      </section>

      {/* Gestão da Lista de Presentes e Cotas */}
      <section className="mt-12">
        <GiftAdminManager gifts={gifts} claims={giftClaims} />
      </section>

      <p className="mt-12 text-xs leading-relaxed text-ink/45">
        LGPD: estes dados devem ser usados apenas para a organização do casamento. Exclua registros a pedido do convidado e apague tudo após o evento.
      </p>
    </main>
  );
}

function SetupNeeded({ db, auth }: { db: boolean; auth: boolean }) {
  return (
    <main className="mx-auto max-w-lg px-5 py-20">
      <h1 className="font-serif text-4xl text-ink">Quase lá!</h1>
      <p className="mt-3 text-ink-soft">
        Para ativar o painel, configure as variáveis de ambiente (na Vercel ou em <code>.env.local</code>):
      </p>
      <ul className="mt-6 space-y-2 text-sm">
        <li>
          {db ? '✅' : '⬜️'} <code>DATABASE_URL</code>: conecte o Neon em Vercel → Storage
        </li>
        <li>
          {auth ? '✅' : '⬜️'} <code>ADMIN_PASSWORD</code> (8+ caracteres) e <code>SESSION_SECRET</code> (16+)
        </li>
      </ul>
    </main>
  );
}
