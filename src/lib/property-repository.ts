import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { properties, type Property, type PropertyCategory, type PropertyStage } from "@/data/properties";
import { launches } from "@/data/launches";
import { createPublicServerClient } from "@/lib/supabase/server";
import { availabilityLabel, validCoordinates } from "@/lib/property-display";
import { applyLaunchOverrides } from "@/lib/launch-overrides";
import { getLaunchOverrides } from "@/lib/launch-overrides-server";

export type PropertyFilters = Partial<Record<"category"|"type"|"city"|"neighborhood"|"stage"|"purpose", string>> & { minPrice?:number;maxPrice?:number;bedrooms?:number;suites?:number;parkingSpaces?:number;minArea?:number;sort?:string };
export interface PropertyRepository { list(filters?:PropertyFilters):Promise<Property[]>;findBySlug(slug:string):Promise<Property|undefined>;related(property:Property):Promise<Property[]>; }
export class PropertyDataError extends Error { constructor(message:string,readonly cause?:unknown){super(message);this.name="PropertyDataError";} }
export type PublishedPropertyInterest = { id:string;slug:string;reference:string };

export async function findPublishedPropertyInterestById(id:string,source=process.env.PROPERTY_DATA_SOURCE):Promise<PublishedPropertyInterest|undefined>{
 if(source==="local"){
  const property=properties.find(item=>item.id===id);
  return property?{id:property.id,slug:property.slug,reference:property.reference}:undefined;
 }
 if(source!=="supabase")throw new PropertyDataError("PROPERTY_DATA_SOURCE deve ser definido explicitamente como local ou supabase.");
 const {data,error}=await createPublicServerClient().from("properties").select("id,slug,reference_code").eq("publication_status","published").eq("id",id).maybeSingle();
 if(error)throw new PropertyDataError("Não foi possível consultar o imóvel publicado.",error);
 return data?{id:data.id,slug:data.slug,reference:data.reference_code}:undefined;
}

export function filterAndSortProperties(source:Property[],f:PropertyFilters={}){return source.filter(p=>(!f.category||p.category===f.category)&&(!f.type||p.type===f.type)&&(!f.city||p.city===f.city)&&(!f.neighborhood||p.neighborhood===f.neighborhood)&&(!f.stage||p.stage===f.stage)&&(!f.purpose||(p.purpose??"sale")===f.purpose)&&(!f.minPrice||p.price>=f.minPrice)&&(!f.maxPrice||p.price<=f.maxPrice)&&(!f.bedrooms||(p.bedrooms??0)>=f.bedrooms)&&(!f.suites||(p.suites??0)>=f.suites)&&(!f.parkingSpaces||(p.parkingSpaces??0)>=f.parkingSpaces)&&(!f.minArea||(p.privateArea??p.totalArea??0)>=f.minArea)).sort((a,b)=>f.sort==="price-asc"?a.price-b.price:f.sort==="price-desc"?b.price-a.price:new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());}

export class LocalPropertyRepository implements PropertyRepository {
 async list(filters:PropertyFilters={}){return filterAndSortProperties([...properties],filters)}
 async findBySlug(slug:string){return properties.find(p=>p.slug===slug)}
 async related(property:Property){return properties.filter(p=>p.id!==property.id&&(p.category===property.category||p.type===property.type)).slice(0,3)}
}

type TermRow={down_payment:number|null;installment_count:number|null;installment_amount:number|null;reinforcement_count:number|null;reinforcement_amount:number|null;financing_balance:number|null;notes:string|null;is_public:boolean};
type RawRow={id:string;slug:string;reference_code:string;title:string;description:string;purpose:string;price:number|null;price_prefix:string|null;bedrooms:number|null;suites:number|null;bathrooms:number|null;half_bathrooms:number|null;parking_spaces:number|null;private_area:number|null;total_area:number|null;built_area:number|null;land_area:number|null;frontage:number|null;depth:number|null;floor_number:number|null;furnished:boolean|null;deeded:boolean|null;registered:boolean|null;terrain_profile:string|null;documentation_notes:string|null;construction_stage:string|null;availability:string;featured:boolean;is_demo:boolean;created_at:string;updated_at:string;categories:{name:string}|null;property_types:{name:string}|null;locations:{city:string;neighborhood:string|null;latitude:number|null;longitude:number|null}|null;commercial_terms:TermRow|TermRow[]|null;property_media:Array<{kind:string;storage_bucket:string;storage_path:string;alt_text:string|null;sort_order:number;is_public:boolean}>;property_videos:Array<{external_url:string;title:string|null}>;property_features:Array<{features:{name:string;kind:string;section:string}|null}>;property_proximities:Array<{name:string;distance:string|null;sort_order:number}>;developments:{name:string;description:string|null;delivery_date:string|null;builders:{name:string}|null}|null};

export class SupabasePropertyRepository implements PropertyRepository {
 constructor(private readonly client:SupabaseClient){}
 private async rows(slug?:string){
  const enhanced="id,slug,reference_code,title,description,purpose,price,price_prefix,bedrooms,suites,bathrooms,half_bathrooms,parking_spaces,private_area,total_area,built_area,land_area,frontage,depth,floor_number,furnished,deeded,registered,terrain_profile,documentation_notes,construction_stage,availability,featured,is_demo,created_at,updated_at,categories(name),property_types(name),locations(city,neighborhood,latitude,longitude),commercial_terms(down_payment,installment_count,installment_amount,reinforcement_count,reinforcement_amount,financing_balance,notes,is_public),property_media(kind,storage_bucket,storage_path,alt_text,sort_order,is_public),property_videos(external_url,title),property_features(features(name,kind,section)),property_proximities(name,distance,sort_order),developments(name,description,delivery_date,builders(name))";
  let enhancedQuery=this.client.from("properties").select(enhanced).eq("publication_status","published");
  if(slug)enhancedQuery=enhancedQuery.eq("slug",slug);
  const enhancedResult=await enhancedQuery;
  let data:unknown=enhancedResult.data;let error=enhancedResult.error;
  if(error&&(error.code==="42703"||error.code==="PGRST200")) { let fallbackQuery=this.client.from("properties").select("id,slug,reference_code,title,description,purpose,price,price_prefix,bedrooms,suites,bathrooms,parking_spaces,private_area,total_area,construction_stage,availability,featured,is_demo,created_at,updated_at,categories(name),property_types(name),locations(city,neighborhood,latitude,longitude),commercial_terms(down_payment,installment_count,installment_amount,reinforcement_count,reinforcement_amount,financing_balance,notes,is_public),property_media(kind,storage_bucket,storage_path,alt_text,sort_order,is_public),property_videos(external_url,title),property_features(features(name,kind)),developments(name,description,delivery_date,builders(name))").eq("publication_status","published");if(slug)fallbackQuery=fallbackQuery.eq("slug",slug);const fallback=await fallbackQuery;data=fallback.data;error=fallback.error; }
  if(error)throw new PropertyDataError("Não foi possível consultar os imóveis publicados.",error);
  return (data??[]) as RawRow[];
 }
 private async all(){return Promise.all((await this.rows()).map(row=>this.map(row,"cover")));}
 private async map(row:RawRow,mediaMode:"cover"|"all"):Promise<Property>{
  const publicMedia=row.property_media.filter(m=>m.is_public).sort((a,b)=>a.sort_order-b.sort_order);
  const media=mediaMode==="cover"?publicMedia.filter(item=>item.kind==="photo").slice(0,1):publicMedia;
  const mediaByBucket=new Map<string,typeof media>();
  for(const item of media){const bucketMedia=mediaByBucket.get(item.storage_bucket)??[];bucketMedia.push(item);mediaByBucket.set(item.storage_bucket,bucketMedia)}
  const signed=(await Promise.all([...mediaByBucket].map(async([bucket,items])=>{const {data,error}=await this.client.storage.from(bucket).createSignedUrls(items.map(item=>item.storage_path),3600);if(error)throw new PropertyDataError("Não foi possível gerar URLs temporárias da mídia.",error);return items.map((item,index)=>{const signedUrl=data?.[index]?.signedUrl;if(!signedUrl)throw new PropertyDataError("Não foi possível gerar URL temporária da mídia.");return {kind:item.kind,url:signedUrl,sortOrder:item.sort_order}})}))).flat().sort((a,b)=>a.sortOrder-b.sortOrder);
  const features=row.property_features.map(x=>x.features).filter((x):x is {name:string;kind:string;section:string}=>Boolean(x)).map(item=>({...item,section:item.section??(item.kind==="infrastructure"?"condominium":item.kind==="differential"?"other":"private")}));const termRows=Array.isArray(row.commercial_terms)?row.commercial_terms:row.commercial_terms?[row.commercial_terms]:[];const terms=termRows.find(t=>t.is_public);
  const coordinates=validCoordinates(row.locations?.latitude,row.locations?.longitude)??undefined;
  return {id:row.id,slug:row.slug,reference:row.reference_code,category:(row.categories?.name==="Imóveis de terceiros"?"Imóveis prontos":row.categories?.name??"Imóveis prontos") as PropertyCategory,type:row.property_types?.name??"Imóvel",purpose:row.purpose==="rent"?"rent":"sale",title:row.title,description:row.description,price:Number(row.price??0),priceLabel:`${row.price_prefix?`${row.price_prefix} `:""}${new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(row.price??0))}`,commercialTerms:terms?.notes??undefined,city:row.locations?.city??"Localização sob consulta",neighborhood:row.locations?.neighborhood??"Região sob consulta",coordinates,bedrooms:row.bedrooms??undefined,suites:row.suites??undefined,bathrooms:row.bathrooms??undefined,halfBathrooms:row.half_bathrooms??undefined,parkingSpaces:row.parking_spaces??undefined,floorNumber:row.floor_number??undefined,privateArea:row.private_area?Number(row.private_area):undefined,totalArea:row.total_area?Number(row.total_area):undefined,builtArea:row.built_area?Number(row.built_area):undefined,landArea:row.land_area?Number(row.land_area):undefined,frontage:row.frontage?Number(row.frontage):undefined,depth:row.depth?Number(row.depth):undefined,area:row.private_area?`${row.private_area} m²`:row.total_area?`${row.total_area} m²`:"Área sob consulta",stage:(row.construction_stage??"Pronto") as PropertyStage,features:features.filter(f=>f.section==="private").map(f=>f.name),differentials:features.filter(f=>f.kind==="differential").map(f=>f.name),infrastructure:features.filter(f=>f.section==="condominium").map(f=>f.name),rooms:features.filter(f=>f.section==="room").map(f=>f.name),otherInformation:features.filter(f=>f.section==="other").map(f=>f.name),furnished:row.furnished??undefined,deeded:row.deeded??undefined,registered:row.registered??undefined,terrainProfile:row.terrain_profile??undefined,documentationNotes:row.documentation_notes??undefined,condominiumName:row.developments?.name??undefined,condominiumDescription:row.developments?.description??undefined,proximities:(row.property_proximities??[]).sort((a,b)=>a.sort_order-b.sort_order).map(item=>({name:item.name,distance:item.distance??undefined})),photos:signed.filter(m=>m.kind==="photo").map(m=>m.url),floorPlans:signed.filter(m=>m.kind==="floor_plan").map(m=>m.url),externalMedia:row.property_videos.map(v=>({url:v.external_url,title:v.title??undefined,type:/youtu(?:be\.com|\.be)/i.test(v.external_url)?"video" as const:"virtual_tour" as const})),builder:row.developments?.builders?.name??undefined,deliveryDate:row.developments?.delivery_date??undefined,availability:availabilityLabel(row.availability),featured:row.featured,isDemo:row.is_demo,createdAt:row.created_at,updatedAt:row.updated_at};
 }
 // Lançamentos do código com a camada de ajustes do painel aplicada
 // (ocultos somem; nome/descrição/construtora/preço editados substituem).
 private async visibleLaunches(){return applyLaunchOverrides(launches,await getLaunchOverrides())}
 async list(filters:PropertyFilters={}){return filterAndSortProperties([...await this.all(),...await this.visibleLaunches()],filters)}
 async findBySlug(slug:string){const launch=(await this.visibleLaunches()).find(item=>item.slug===slug);if(launch)return launch;if(launches.some(item=>item.slug===slug))return undefined;const row=(await this.rows(slug))[0];return row?this.map(row,"all"):undefined}
 async related(property:Property){return [...await this.all(),...await this.visibleLaunches()].filter(p=>p.id!==property.id&&(p.category===property.category||p.type===property.type)).slice(0,3)}
}

export function createPropertyRepository(source=process.env.PROPERTY_DATA_SOURCE):PropertyRepository{
 if(source==="local")return new LocalPropertyRepository();
 if(source==="supabase")return new SupabasePropertyRepository(createPublicServerClient());
 throw new PropertyDataError("PROPERTY_DATA_SOURCE deve ser definido explicitamente como local ou supabase.");
}
export const propertyRepository:PropertyRepository={
 list(filters){return createPropertyRepository().list(filters)},
 findBySlug(slug){return createPropertyRepository().findBySlug(slug)},
 related(property){return createPropertyRepository().related(property)},
};
