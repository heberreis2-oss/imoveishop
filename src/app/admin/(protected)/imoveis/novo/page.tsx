import { PropertyForm } from "@/components/admin/property-form";
import { getPropertyLookups } from "@/lib/admin-properties";
export const metadata={title:"Novo imóvel — Administração",robots:{index:false,follow:false}};
export default async function NewPropertyPage(){const lookups=await getPropertyLookups();return <main className="admin-main"><header className="admin-page-heading"><div><p className="eyebrow">Cadastro manual</p><h1>Novo imóvel</h1><p>O cadastro inicia privado e não será publicado automaticamente.</p></div></header><PropertyForm {...lookups}/></main>}
