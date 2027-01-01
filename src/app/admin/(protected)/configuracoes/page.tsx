import { ProfessionalSettingsForm } from "@/components/admin/professional-settings-form";
import { getProfessionalProfile } from "@/lib/professional-profile";

export default async function SettingsPage() {
  const profile = await getProfessionalProfile();
  return <main className="admin-main"><header className="admin-page-heading"><div><p className="eyebrow">Configurações</p><h1>Dados do site</h1><p>Gerencie o perfil profissional exibido aos visitantes.</p></div><span className="admin-live-status"><i/> Publicação ativa</span></header><ProfessionalSettingsForm initialProfile={profile}/></main>;
}
