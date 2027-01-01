"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "@/app/admin/actions";

const initialState: LoginState = {};

export function LoginForm({ nextPath }: { nextPath: string }) {
  const [state, action, pending] = useActionState(loginAction, initialState);

  return (
    <form action={action} className="admin-login-form">
      <input type="hidden" name="next" value={nextPath} />
      <label htmlFor="admin-email">
        <span>E-mail</span>
        <input id="admin-email" name="email" type="email" autoComplete="username" required aria-invalid={state.field === "email"} />
      </label>
      <label htmlFor="admin-password">
        <span>Senha</span>
        <input id="admin-password" name="password" type="password" autoComplete="current-password" required aria-invalid={state.field === "password"} />
      </label>
      {state.message && <p className="admin-form-error" role="alert">{state.message}</p>}
      <button type="submit" disabled={pending}>{pending ? "Validando…" : "Entrar com segurança"}</button>
    </form>
  );
}
