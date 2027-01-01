import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";
import { getAdminAccess } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Acesso administrativo", robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ next?: string; senha?: string; convite?: string }> }) {
  const access = await getAdminAccess();
  if (access.status === "authorized") redirect("/admin");
  const { next, senha, convite } = await searchParams;
  const nextPath = typeof next === "string" && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";

  return (
    <main className="admin-auth-page">
      <section className="admin-login-card">
        <div className="admin-login-brand">
          <Image src="/brand/logo-hr.png" width={88} height={88} alt="Monograma HR" priority />
          <div><strong>Heber Reis</strong><span>Administração imobiliária</span></div>
        </div>
        <p className="eyebrow">Área restrita</p>
        <h1>Acesso administrativo</h1>
        <p>Entre com a conta previamente autorizada. Não há cadastro público de administradores.</p>
        {senha === "definida" && <p className="admin-form-success" role="status">Senha definida. Entre com sua conta administrativa.</p>}
        {convite === "invalido" && <p className="admin-form-error" role="alert">O convite expirou ou já foi utilizado. Solicite um novo convite.</p>}
        <LoginForm nextPath={nextPath} />
        <small>Heber Reis — Corretor de Imóveis — CRECI-PR 55693</small>
      </section>
    </main>
  );
}
