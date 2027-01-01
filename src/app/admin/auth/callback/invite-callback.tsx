"use client";

import type { EmailOtpType } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const allowedTypes = new Set<EmailOtpType>(["invite", "recovery", "signup", "email"]);

export function InviteCallback() {
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    async function acceptInvite() {
      const supabase = createClient();
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const tokenHash = url.searchParams.get("token_hash");
      const rawType = url.searchParams.get("type");
      const hash = new URLSearchParams(url.hash.slice(1));
      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      let authError = null;

      if (code) ({ error: authError } = await supabase.auth.exchangeCodeForSession(code));
      else if (tokenHash && rawType && allowedTypes.has(rawType as EmailOtpType)) {
        ({ error: authError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: rawType as EmailOtpType }));
      } else if (accessToken && refreshToken) {
        ({ error: authError } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }));
      }

      const { data, error: claimsError } = await supabase.auth.getClaims();
      if (!active) return;
      if (authError || claimsError || typeof data?.claims?.sub !== "string") return setError(true);
      window.history.replaceState(null, "", "/admin/auth/callback");
      window.location.replace("/admin/definir-senha");
    }
    void acceptInvite();
    return () => { active = false; };
  }, []);

  if (error) return <div className="admin-access-message" role="alert"><p>Este convite expirou, já foi utilizado ou é inválido. Solicite um novo convite no Supabase.</p><Link href="/admin/login">Voltar ao login</Link></div>;
  return <p>Validando a sessão segura do convite…</p>;
}
