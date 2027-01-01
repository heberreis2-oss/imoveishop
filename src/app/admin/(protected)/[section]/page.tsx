import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LockKeyhole } from "lucide-react";

const sections: Record<string, { title: string; description: string }> = {
  imoveis: { title: "Meus imóveis", description: "Cadastro, edição, publicação e arquivamento de imóveis." },
  empreendimentos: { title: "Empreendimentos", description: "Gestão de lançamentos e empreendimentos imobiliários." },
  construtoras: { title: "Construtoras", description: "Cadastro e relacionamento de construtoras." },
  "plantas-unidades": { title: "Plantas e unidades", description: "Gestão comercial de plantas, unidades e disponibilidade." },
  midias: { title: "Mídias", description: "Upload e organização de fotografias, plantas e documentos." },
  configuracoes: { title: "Configurações", description: "Preferências e conteúdo institucional do site." },
};

export const metadata: Metadata = { title: "Módulo administrativo", robots: { index: false, follow: false } };

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const content = sections[section];
  if (!content) notFound();
  return <main className="admin-main"><header className="admin-page-heading"><div><p className="eyebrow">Módulo administrativo</p><h1>{content.title}</h1><p>{content.description}</p></div></header><section className="admin-coming-soon"><LockKeyhole /><p className="eyebrow">Preparado para a próxima subetapa</p><h2>Funcionalidade ainda não implementada</h2><p>Este acesso foi estruturado na interface, mas operações de cadastro e edição permanecem desabilitadas até autorização expressa.</p><Link href="/admin"><ArrowLeft /> Voltar à visão geral</Link></section></main>;
}
