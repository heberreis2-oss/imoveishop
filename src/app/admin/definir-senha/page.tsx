import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getAdminAccess } from "@/lib/admin-auth";
import { PasswordForm } from "./password-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Definir senha administrativa", robots: { index: false, follow: false } };

export default async function SetAdminPasswordPage() {
  const access = await getAdminAccess();
  if (access.status === "anonymous") redirect("/admin/login?convite=invalido");
  if (access.status === "forbidden") redirect("/admin/nao-autorizado");
  return (
    <main className="admin-auth-page"><section className="admin-login-card">
      <div className="admin-login-brand">
        <Image src="/brand/logo-hr.png" width={88} height={88} alt="Monograma HR" priority />
        <div><strong>Heber Reis</strong><span>Administração imobiliária</span></div>
      </div>
      <p className="eyebrow">Convite confirmado</p><h1>Defina sua senha</h1>
      <p>Crie uma senha exclusiva. Ela será enviada diretamente ao Supabase e nunca ficará armazenada no site.</p>
      <PasswordForm />
    </section></main>
  );
}
