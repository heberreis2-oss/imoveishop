import test from "node:test";
import assert from "node:assert/strict";
import { propertyInformationSections } from "../src/lib/property-information.ts";
import type { Property } from "../src/data/properties.ts";

const base:Property={id:"1",slug:"imovel",reference:"CA0001",category:"Imóveis de terceiros",type:"Casa",title:"Imóvel",description:"Descrição",price:1,priceLabel:"R$ 1,00",city:"Maringá",neighborhood:"Centro",area:"",stage:"Pronto",features:[],photos:[],availability:"Disponível",featured:false,createdAt:"2026-01-01",updatedAt:"2026-01-01"};

test("oculta seções vazias, zeros e estados não informados",()=>{
  const sections=propertyInformationSections({...base,bedrooms:0,totalArea:0,furnished:undefined});
  assert.deepEqual(sections,[]);
});

test("terreno não exibe dormitórios e preserva dimensões preenchidas",()=>{
  const sections=propertyInformationSections({...base,type:"Terreno",bedrooms:3,landArea:500,frontage:12});
  assert.equal(sections.some(section=>section.items.some(item=>item.label==="Dormitórios")),false);
  assert.deepEqual(sections.find(section=>section.key==="areas")?.items.map(item=>item.label),["Área do terreno","Frente"]);
});

test("mantém Não como informação explícita e distância opcional",()=>{
  const sections=propertyInformationSections({...base,furnished:false,proximities:[{name:"Escola"},{name:"Mercado",distance:"500 m"}]});
  assert.deepEqual(sections.find(section=>section.key==="other")?.items,[{label:"Mobilado",value:"Não"}]);
  assert.equal(sections.find(section=>section.key==="proximities")?.items[1].value,"500 m");
});
