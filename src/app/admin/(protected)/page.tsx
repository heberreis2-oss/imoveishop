import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Clock3, FilePenLine, Home, PackageCheck, Warehouse } from "lucide-react";
import { getAdminDashboard } from "@/lib/admin-dashboard";

export const metadata: Metadata = { title: "Visão geral administrativa", robots: { index: false, follow: false } };

const statusLabels: Record<string, string> = { draft: "Rascunho", review: "Em revisão", published: "Publicado", archived: "Arquivado" };

export default async function AdminPage() {
  const dashboard = await getAdminDashboard();
  if (!dashboard.ok) throw new Error("Não foi possível carregar os indicadores administrativos.");

  const cards = [
    { label: "Total de imóveis", value: dashboard.total, icon: Home },
    { label: "Publicados", value: dashboard.published, icon: PackageCheck },
    { label: "Rascunhos", value: dashboard.drafts, icon: FilePenLine },
    { label: "Arquivados", value: dashboard.archived, icon: Warehouse },
    { label: "Empreendimentos", value: dashboard.developments, icon: Building2 },
  ];

  return (
    <main className="admin-main">
      <header className="admin-page-heading">
        <div><p className="eyebrow">Painel administrativo</p><h1>Visão geral</h1><p>Indicadores atualizados diretamente do Supabase.</p></div>
        <span className="admin-live-status"><i /> Dados reais</span>
      </header>

      <section className="admin-metric-grid" aria-label="Indicadores imobiliários">
        {cards.map(({ label, value, icon: Icon }) => <article className="admin-metric" key={label}><span><Icon aria-hidden="true" /></span><strong>{value}</strong><p>{label}</p></article>)}
      </section>

      <div className="admin-dashboard-grid">
        <section className="admin-panel">
          <header><div><p className="eyebrow">Atualizações</p><h2>Imóveis recentes</h2></div><Clock3 aria-hidden="true" /></header>
          {dashboard.recent.length ? (
            <div className="admin-recent-list">
              {dashboard.recent.map((property) => (
                <article key={property.id}>
                  <div><strong>{property.title}</strong><span>{property.reference_code} · {new Intl.DateTimeFormat("pt-BR").format(new Date(property.created_at))}</span></div>
                  <small data-status={property.publication_status}>{statusLabels[property.publication_status] ?? property.publication_status}</small>
                </article>
              ))}
            </div>
          ) : <div className="admin-empty"><Home aria-hidden="true" /><strong>Nenhum imóvel cadastrado</strong><p>Os imóveis reais aparecerão aqui quando o módulo de cadastro for implementado.</p></div>}
        </section>

        <section className="admin-panel admin-shortcuts">
          <header><div><p className="eyebrow">Próximas etapas</p><h2>Atalhos de gestão</h2></div></header>
          <p>Gerencie imóveis reais no Supabase. Os módulos adiados permanecem preservados fora da navegação.</p>
          <Link href="/admin/imoveis"><span><Home />Meus imóveis<small>Disponível</small></span><ArrowRight /></Link>
        </section>
      </div>
    </main>
  );
}
