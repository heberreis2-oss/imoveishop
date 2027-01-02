import { notFound } from "next/navigation";
import { PropertyForm } from "@/components/admin/property-form";
import { DeletePropertyButton } from "@/components/admin/delete-property-button";
import { getAdminProperty, getPropertyLookups } from "@/lib/admin-properties";
export const metadata={title:"Editar imóvel — Administração",robots:{index:false,follow:false}};
export default async function EditPropertyPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{salvo?:string}>}){const [{id},query]=await Promise.all([params,searchParams]);const [property,lookups]=await Promise.all([getAdminProperty(id),getPropertyLookups()]);if(!property)notFound();return <main className="admin-main"><header className="admin-page-heading"><div><p className="eyebrow">Cadastro manual</p><h1>Editar imóvel</h1><p>{String(property.reference_code)} · alterações externas permanecem protegidas.</p></div></header>{query.salvo==="1"&&<p className="admin-form-success" role="status">Imóvel salvo com sucesso.</p>}<PropertyForm initial={property as unknown as Record<string,unknown>} {...lookups}/><DeletePropertyButton id={id} title={String(property.title)} variant="zone"/></main>}
