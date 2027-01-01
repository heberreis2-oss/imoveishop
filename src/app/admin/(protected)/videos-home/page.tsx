import type { Metadata } from "next";
import { HomeVideoManager } from "@/components/admin/home-video-manager";

export const metadata: Metadata = { title: "Vídeos da página inicial", robots: { index: false, follow: false } };
export default function HomeVideosPage() {
  return <main className="admin-main"><header className="admin-page-heading"><div><p className="eyebrow">Conteúdo institucional</p><h1>Vídeos da página inicial</h1><p>Gerencie as três posições verticais exibidas na página inicial.</p></div></header><HomeVideoManager /></main>;
}
