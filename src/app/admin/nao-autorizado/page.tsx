import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "@/app/admin/actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Acesso não autorizado", robots: { index: false, follow: false } };

export default function AdminForbiddenPage() {
  return (
    <main className="admin-auth-page">
      <section className="admin-login-card admin-access-message">
        <p className="eyebrow">Acesso restrito</p>
        <h1>Conta sem autorização administrativa</h1>
        <p>A autenticação não concede acesso automático ao painel. Solicite a autorização ao responsável pelo projeto.</p>
        <form action={logoutAction}><button type="submit">Encerrar sessão</button></form>
        <Link href="/">Voltar ao site</Link>
      </section>
    </main>
  );
}
