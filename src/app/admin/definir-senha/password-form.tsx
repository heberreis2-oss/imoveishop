"use client";

import { useActionState } from "react";
import { setInvitedPasswordAction, type PasswordState } from "@/app/admin/actions";

const initialState: PasswordState = {};

export function PasswordForm() {
  const [state, action, pending] = useActionState(setInvitedPasswordAction, initialState);
  return (
    <form action={action} className="admin-login-form">
      <label htmlFor="new-password"><span>Nova senha</span><input id="new-password" name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
      <label htmlFor="password-confirmation"><span>Confirme a nova senha</span><input id="password-confirmation" name="passwordConfirmation" type="password" autoComplete="new-password" minLength={12} required /></label>
      <small>Use ao menos 12 caracteres, com letras maiúsculas, minúsculas e números.</small>
      {state.message && <p className="admin-form-error" role="alert">{state.message}</p>}
      <button type="submit" disabled={pending}>{pending ? "Salvando…" : "Definir senha com segurança"}</button>
    </form>
  );
}
