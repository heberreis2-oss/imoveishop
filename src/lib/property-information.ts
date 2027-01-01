import type { Property } from "@/data/properties";

export type PropertyInformationItem = { label:string; value?:string };
export type PropertyInformationSection = { key:string; title:string; items:PropertyInformationItem[] };
const quantity=(value:number|undefined,singular:string,plural:string):PropertyInformationItem[]=>value&&value>0?[{label:value===1?singular:plural,value:String(value)}]:[];
const area=(value:number|undefined,label:string,unit="m²"):PropertyInformationItem[]=>value&&value>0?[{label,value:`${new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(value)} ${unit}`}]:[];
const yesNo=(value:boolean|undefined,label:string):PropertyInformationItem[]=>value===undefined?[]:[{label,value:value?"Sim":"Não"}];

export function propertyInformationSections(property:Property):PropertyInformationSection[] {
  const isLand=property.type.toLowerCase()==="terreno";
  return [
    {key:"highlights",title:"Cômodos e características",items:[...(!isLand?quantity(property.bedrooms,"Dormitório","Dormitórios"):[]),...(!isLand?quantity(property.suites,"Suíte","Suítes"):[]),...(!isLand?quantity(property.parkingSpaces,"Vaga","Vagas"):[]),...area(property.builtArea,"Área construída"),...property.features.map(label=>({label}))]},
    {key:"condominium",title:"Características do condomínio",items:(property.infrastructure??[]).map(label=>({label}))},
    {key:"rooms",title:"Cômodos",items:isLand?[]:[...quantity(property.bedrooms,"Dormitório","Dormitórios"),...quantity(property.suites,"Suíte","Suítes"),...quantity(property.bathrooms,"Banheiro","Banheiros"),...quantity(property.halfBathrooms,"Lavabo","Lavabos"),...quantity(property.parkingSpaces,"Vaga","Vagas"),...(property.rooms??[]).map(label=>({label}))]},
    {key:"areas",title:"Áreas",items:[...area(property.privateArea,"Área privativa"),...area(property.builtArea,"Área construída"),...area(property.totalArea,"Área total"),...area(property.landArea,"Área do terreno"),...area(property.frontage,"Frente","m"),...area(property.depth,"Profundidade","m")]},
    {key:"other",title:"Outras informações",items:[...(property.stage&&property.stage!=="Pronto"?[{label:"Situação",value:property.stage}]:[]),...(property.floorNumber!==undefined?[{label:"Andar",value:String(property.floorNumber)}]:[]),...(property.terrainProfile?[{label:"Perfil do terreno",value:property.terrainProfile}]:[]),...yesNo(property.furnished,"Mobilado"),...yesNo(property.deeded,"Escriturado"),...yesNo(property.registered,"Averbado/registrado"),...(property.otherInformation??[]).map(label=>({label})),...(property.documentationNotes?[{label:property.documentationNotes}]:[])]},
    {key:"proximities",title:"Proximidades",items:(property.proximities??[]).map(item=>({label:item.name,value:item.distance}))},
  ].filter(section=>section.items.length);
}
