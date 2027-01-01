import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { MapPin } from "lucide-react";
import { properties } from "@/data/properties";
import { propertyRepository } from "@/lib/property-repository";
import { Header } from "@/components/header";
import { SiteFooter } from "@/components/site-footer";
import { PropertyGallery } from "@/components/property-gallery";
import { PropertyActions } from "@/components/property-actions";
import { PropertyCard } from "@/components/property-card";
import { FloorPlanGallery } from "@/components/floor-plan-gallery";
import { youtubeEmbedUrl } from "@/lib/media-validation";
import { CommercialLeadForm } from "@/components/commercial-lead-form";
import { PropertyInformationSections } from "@/components/property-information-sections";
import { propertyStructuredData, serializeJsonLd } from "@/lib/seo";

export const revalidate=300;
const getPropertyBySlug=cache((slug:string)=>propertyRepository.findBySlug(slug));
export function generateStaticParams(){return process.env.PROPERTY_DATA_SOURCE==="local"?properties.map(({slug})=>({slug})):[];}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const {slug}=await params;const p=await getPropertyBySlug(slug);if(!p)return {title:"Imóvel não encontrado",robots:{index:false,follow:false}};return {title:p.title,description:p.description,alternates:{canonical:`/imoveis/${p.slug}`},robots:{index:p.isDemo===false,follow:p.isDemo===false},openGraph:{title:`${p.title}${p.isDemo?" | Demonstração":""}`,description:p.description,url:`/imoveis/${p.slug}`,type:"website"},twitter:{card:"summary_large_image",title:p.title,description:p.description}}}

export default async function PropertyPage({params}:{params:Promise<{slug:string}>}) {
  const {slug}=await params;const p=await getPropertyBySlug(slug);if(!p)notFound();const related=await propertyRepository.related(p);const structuredData=propertyStructuredData(p);
  return <>{structuredData&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:serializeJsonLd(structuredData)}}/>}<div className="inner-header"><Header/></div><main className="property-detail">
    {p.isDemo&&<div className="demo-strip">Imóvel fictício · Conteúdo exclusivamente demonstrativo</div>}
    <div className="shell detail-breadcrumb"><Link href="/imoveis">Imóveis</Link><span>/</span><span>{p.title}</span></div>
    <section className="shell detail-heading"><div><p className="eyebrow">{p.category} · Ref. {p.reference}</p><h1>{p.title}</h1><p><MapPin/> {p.neighborhood}, {p.city}{p.isDemo?" · localização aproximada demonstrativa":""}</p></div><div className="detail-price">{p.isDemo&&<small>Valor demonstrativo</small>}<strong>{p.priceLabel}</strong><span>{p.availability}</span></div></section>
    <PropertyGallery photos={p.photos} title={p.title}/>
    <section className="shell detail-layout"><article className="detail-content"><PropertyInformationSections property={p}/>
      {p.floorPlans&&p.floorPlans.length>0&&<section className="detail-section"><h2>Plantas</h2><FloorPlanGallery plans={p.floorPlans} title={p.title}/></section>}
      {p.externalMedia&&p.externalMedia.length>0&&<section className="detail-section"><h2>Vídeos e tours virtuais</h2><div className="external-media-public">{p.externalMedia.map(item=>{const embed=item.type==="video"?youtubeEmbedUrl(item.url):null;return <article key={item.url}><h3>{item.title||(item.type==="video"?"Vídeo":"Tour virtual")}</h3>{embed?<iframe src={embed} title={item.title||"Vídeo do imóvel"} loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:<a href={item.url} target="_blank" rel="noopener noreferrer">Abrir tour virtual</a>}</article>})}</div></section>}
      {p.coordinates&&<section className="detail-section"><h2>Localização</h2><iframe className="property-map" title="Mapa da localização autorizada" loading="lazy" referrerPolicy="no-referrer" src={`https://www.openstreetmap.org/export/embed.html?bbox=${p.coordinates.longitude-0.008}%2C${p.coordinates.latitude-0.006}%2C${p.coordinates.longitude+0.008}%2C${p.coordinates.latitude+0.006}&layer=mapnik&marker=${p.coordinates.latitude}%2C${p.coordinates.longitude}`}/></section>}
      <section className="detail-section professional-signature"><strong>Heber Reis</strong><span>Corretor de imóveis · CRECI-PR 55693</span></section>
    </article><aside><PropertyActions title={p.title} reference={p.reference} slug={p.slug}/>{p.isDemo&&<p>Os dados desta página são fictícios e não constituem anúncio ou oferta imobiliária.</p>}<CommercialLeadForm property={{id:p.id,title:p.title,reference:p.reference,isLaunch:["Lançamentos","Imóveis na planta"].includes(p.category)}} priceLabel={p.priceLabel}/></aside></section>
    {related.length>0&&<section className="related section-pad"><div className="shell"><p className="eyebrow">Continue explorando</p><h2>Imóveis relacionados</h2><div className="property-grid">{related.map(item=><Link href={`/imoveis/${item.slug}`} key={item.id}><PropertyCard property={item}/></Link>)}</div></div></section>}
  </main><SiteFooter/></>;
}
