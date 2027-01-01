export type PropertyCategory = "Lançamentos" | "Imóveis na planta" | "Imóveis prontos" | "Imóveis de terceiros" | "Terrenos" | "Investimentos imobiliários";
export type PropertyStage = "Lançamento" | "Em obras" | "Pronto" | "Terreno";
export type PropertyExternalMedia = { url:string; title?:string; type:"video"|"virtual_tour" };

export type Property = {
  id: string; slug: string; reference: string; category: PropertyCategory; type: string; purpose?: "sale" | "rent";
  title: string; description: string; price: number; priceLabel: string; commercialTerms?: string;
  city: string; neighborhood: string; coordinates?: { latitude: number; longitude: number };
  bedrooms?: number; suites?: number; bathrooms?: number; parkingSpaces?: number;
  halfBathrooms?: number; floorNumber?: number; privateArea?: number; totalArea?: number; builtArea?: number; landArea?: number; frontage?: number; depth?: number; area: string; stage: PropertyStage;
  features: string[]; differentials?: string[]; infrastructure?: string[]; rooms?: string[]; otherInformation?: string[];
  furnished?: boolean; deeded?: boolean; registered?: boolean; terrainProfile?: string; documentationNotes?: string;
  condominiumName?: string; condominiumDescription?: string; proximities?: Array<{name:string;distance?:string}>;
  photos: string[]; floorPlans?: string[]; externalMedia?: PropertyExternalMedia[]; builder?: string; deliveryDate?: string;
  availability: "Disponível" | "Reservado" | "Vendido" | "Indisponível" | "Sob consulta"; featured: boolean; createdAt: string; updatedAt: string;
  isDemo?: boolean;
};

const photos = {
  a: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85",
  b: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1800&q=85",
  c: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=85",
  d: "https://images.unsplash.com/photo-1600607688969-a5bfcd646154?auto=format&fit=crop&w=1800&q=85",
  e: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1800&q=85",
  f: "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1800&q=85",
};

export const properties: Property[] = [
  { id:"1",slug:"residencia-horizonte",reference:"DEMO-001",category:"Imóveis de terceiros",type:"Casa",title:"Residência Horizonte",description:"Residência demonstrativa de arquitetura contemporânea, criada exclusivamente para validar a experiência do catálogo.",price:2480000,priceLabel:"R$ 2.480.000",city:"Maringá",neighborhood:"Região Sul",bedrooms:4,suites:4,bathrooms:5,parkingSpaces:3,privateArea:312,totalArea:480,area:"312 m²",stage:"Pronto",features:["Sala integrada","Cozinha planejada","Área gourmet"],differentials:["Projeto contemporâneo","Iluminação natural"],infrastructure:["Piscina","Jardim"],photos:[photos.a,photos.b,photos.c],availability:"Disponível",featured:true,createdAt:"2026-11-20",updatedAt:"2026-12-01" },
  { id:"2",slug:"apartamento-aurora",reference:"DEMO-002",category:"Imóveis de terceiros",type:"Apartamento",title:"Apartamento Aurora",description:"Apartamento fictício com ambientes amplos e integração social, usado apenas como conteúdo demonstrativo.",price:1390000,priceLabel:"R$ 1.390.000",city:"Maringá",neighborhood:"Região Central",bedrooms:3,suites:3,bathrooms:4,parkingSpaces:2,privateArea:186,totalArea:240,area:"186 m²",stage:"Pronto",features:["Varanda ampla","Lavabo","Elevador privativo"],infrastructure:["Salão de festas","Academia","Piscina"],photos:[photos.b,photos.d,photos.e],availability:"Disponível",featured:true,createdAt:"2026-11-28",updatedAt:"2026-12-02" },
  { id:"3",slug:"casa-jardim-sereno",reference:"DEMO-003",category:"Investimentos imobiliários",type:"Casa",title:"Casa Jardim Sereno",description:"Imóvel demonstrativo concebido para apresentar possibilidades de investimento residencial em Maringá.",price:1980000,priceLabel:"R$ 1.980.000",city:"Maringá",neighborhood:"Região Leste",bedrooms:3,suites:3,bathrooms:4,parkingSpaces:3,privateArea:268,totalArea:420,area:"268 m²",stage:"Pronto",features:["Home office","Espaço gourmet","Despensa"],differentials:["Planta funcional","Acabamentos premium"],photos:[photos.c,photos.a,photos.f],availability:"Sob consulta",featured:true,createdAt:"2026-10-15",updatedAt:"2026-11-30" },
  { id:"4",slug:"edificio-aurea",reference:"DEMO-004",category:"Lançamentos",type:"Apartamento",title:"Edifício Áurea",description:"Empreendimento inteiramente fictício para demonstração de uma página de lançamento imobiliário.",price:980000,priceLabel:"A partir de R$ 980.000",commercialTerms:"Condições apresentadas somente mediante cadastro futuro; não constituem oferta comercial.",city:"Maringá",neighborhood:"Região Central",bedrooms:3,suites:2,bathrooms:3,parkingSpaces:2,privateArea:128,totalArea:184,area:"128 a 184 m²",stage:"Lançamento",features:["Opções de planta","Varanda gourmet"],differentials:["Áreas comuns equipadas","Acesso controlado"],infrastructure:["Piscina","Coworking","Espaço fitness"],photos:[photos.d,photos.b,photos.e],floorPlans:[photos.f],builder:"Construtora demonstrativa",deliveryDate:"Previsão demonstrativa: 2029",availability:"Disponível",featured:false,createdAt:"2026-12-05",updatedAt:"2026-12-05" },
  { id:"5",slug:"reserva-das-arvores",reference:"DEMO-005",category:"Terrenos",type:"Terreno",title:"Reserva das Árvores",description:"Loteamento fictício utilizado para demonstrar a categoria de terrenos, sem localização ou oferta real.",price:450000,priceLabel:"A partir de R$ 450.000",city:"Paiçandu",neighborhood:"Região Metropolitana",parkingSpaces:0,totalArea:360,area:"300 a 540 m²",stage:"Terreno",features:["Lotes demonstrativos","Topografia ilustrativa"],photos:[photos.e,photos.a],availability:"Sob consulta",featured:false,createdAt:"2026-09-12",updatedAt:"2026-11-10" },
  { id:"6",slug:"essenza-residence",reference:"DEMO-006",category:"Imóveis na planta",type:"Apartamento",title:"Essenza Residence",description:"Projeto fictício na planta criado para testar filtros, campos opcionais e apresentação comercial.",price:720000,priceLabel:"A partir de R$ 720.000",city:"Sarandi",neighborhood:"Região Central",bedrooms:2,suites:1,bathrooms:2,parkingSpaces:1,privateArea:82,totalArea:110,area:"82 m²",stage:"Em obras",features:["Sacada","Churrasqueira"],infrastructure:["Playground","Salão de festas"],photos:[photos.f,photos.d,photos.b],deliveryDate:"Previsão demonstrativa: 2028",availability:"Disponível",featured:false,createdAt:"2026-12-07",updatedAt:"2026-12-07" },
];

export const featuredProperties = properties.filter((item) => item.featured);
export const launches = properties.filter((item) => ["Lançamentos","Imóveis na planta"].includes(item.category)).slice(0,2);
