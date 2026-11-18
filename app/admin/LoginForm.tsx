'use client';

import { useActionState } from 'react';
import { loginAction } from './actions';

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <main className="grid min-h-[100svh] place-items-center px-5">
      <form action={action} className="w-full max-w-sm rounded-3xl bg-[#fdf8f1] p-8 shadow-[0_24px_50px_-24px_rgb(52_37_31/0.45)]">
        <p className="font-hand text-3xl text-brick">área dos noivos</p>
        <h1 className="mt-1 font-serif text-3xl text-ink">Entrar no painel</h1>
        <label htmlFor="password" className="field-label mt-6">Senha</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className="field" autoFocus />
        {state?.error && <p className="field-error" role="alert">{state.error}</p>}
        <button className="btn-primary mt-6 w-full" disabled={pending}>{pending ? 'Entrando...' : 'Entrar'}</button>
      </form>
    </main>
  );
}

