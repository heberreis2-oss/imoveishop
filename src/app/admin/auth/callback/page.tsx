import type { Metadata } from "next";
import Image from "next/image";
import { InviteCallback } from "./invite-callback";

export const metadata: Metadata = { title: "Validando convite", robots: { index: false, follow: false } };

export default function AdminAuthCallbackPage() {
  return (
    <main className="admin-auth-page"><section className="admin-login-card">
      <div className="admin-login-brand">
        <Image src="/brand/logo-hr.png" width={88} height={88} alt="Monograma HR" priority />
        <div><strong>Heber Reis</strong><span>Administração imobiliária</span></div>
      </div>
      <p className="eyebrow">Convite administrativo</p><h1>Validando acesso</h1><InviteCallback />
    </section></main>
  );
}
