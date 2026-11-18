/**
 * Cria as tabelas no Postgres. Uso: npm run db:setup
 * (lê DATABASE_URL do ambiente ou do arquivo .env.local)
 */
import { ensureSchema } from '../lib/db.ts';

try {
  process.loadEnvFile('.env.local');
} catch {
  /* sem .env.local, usa o ambiente */
}

if (!process.env.DATABASE_URL) {
  console.error('✗ DATABASE_URL não definida (crie .env.local a partir de .env.example).');
  process.exit(1);
}

await ensureSchema();
console.log('✓ Banco pronto: tabelas settings, invites, rsvps e rate_events.');

