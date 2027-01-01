import type { Property } from "@/data/properties";

// Lançamentos cadastrados a partir das tabelas da DWV (conferidas em 2027-01-01).
// Preços são "a partir de" (menor unidade disponível na tabela) e devem ser
// atualizados quando a tabela mudar. Fotos: galerias do DWV.
const leisure = ["Academia","Área gourmet","Bar","Bicicletário","Coworking","Delivery room","Espaço de descompressão","Horta coletiva","Lavanderia compartilhada","Pet wash","Piscina","Rent room","Rooftop","Skybar","Solarium"];

export const launches: Property[] = [
  {
    id: "lanc-be-dumont", slug: "be-dumont", reference: "BE-DUMONT", category: "Lançamentos", type: "Studio",
    title: "BE Dumont — studios e lofts ao lado do Parque do Ingá",
    description: "Studios e lofts de 26,20 a 33,60 m² na Rua Santos Dumont, 1645, Zona 01, ao lado do Parque do Ingá. Empreendimento da BE — A Moradia do Futuro, com lazer completo e áreas compartilhadas. Obra iniciada em fevereiro de 2026, com previsão de entrega em abril de 2029. Incorporação registrada sob o nº 146851. Valores a partir de, conforme tabela atualizada em 09/12/2026; disponibilidade e condições confirmadas no atendimento.",
    price: 385000, priceLabel: "A partir de R$ 385.000",
    city: "Maringá", neighborhood: "Zona 01", coordinates: { latitude: -23.42231, longitude: -51.92874 }, bedrooms: 1, parkingSpaces: 1,
    privateArea: 26.2, area: "26,20 a 33,60 m²", stage: "Em obras",
    features: ["Studios e lofts", "1 dormitório", "1 vaga"], infrastructure: leisure,
    photos: ["/lancamentos/be-dumont/1.webp", "/lancamentos/be-dumont/2.webp", "/lancamentos/be-dumont/3.webp", "/lancamentos/be-dumont/4.webp", "/lancamentos/be-dumont/5.webp", "/lancamentos/be-dumont/6.webp", "/lancamentos/be-dumont/7.webp", "/lancamentos/be-dumont/8.webp", "/lancamentos/be-dumont/9.webp", "/lancamentos/be-dumont/10.webp", "/lancamentos/be-dumont/11.webp", "/lancamentos/be-dumont/12.webp", "/lancamentos/be-dumont/13.webp", "/lancamentos/be-dumont/14.webp", "/lancamentos/be-dumont/15.webp", "/lancamentos/be-dumont/16.webp", "/lancamentos/be-dumont/17.webp", "/lancamentos/be-dumont/18.webp"],
    builder: "BE — A Moradia do Futuro", deliveryDate: "Previsão de entrega: abril de 2029",
    availability: "Disponível", featured: false, createdAt: "2027-01-01", updatedAt: "2027-01-01",
  },
  {
    id: "lanc-be-garden", slug: "be-garden-kaa-square", reference: "BE-GARDEN", category: "Lançamentos", type: "Studio",
    title: "BE Garden Kaá Square — studios integrados a open mall",
    description: "Studios de 32,50 a 33,16 m² na Av. Senador Petrônio Portela, 923, Jardim Aclimação, integrados ao open mall Kaá Square. Empreendimento da BE — A Moradia do Futuro, em fase final de obra (89% concluída), com previsão de entrega em janeiro de 2027. Incorporação registrada sob o nº 1239690. Valores a partir de, conforme tabela atualizada em 01/12/2026; disponibilidade e condições confirmadas no atendimento.",
    price: 399000, priceLabel: "A partir de R$ 399.000",
    city: "Maringá", neighborhood: "Jardim Aclimação", coordinates: { latitude: -23.44435, longitude: -51.9184 }, bedrooms: 1, parkingSpaces: 1,
    privateArea: 32.5, area: "32,50 a 33,16 m²", stage: "Em obras",
    features: ["Studios", "1 dormitório", "1 a 2 vagas", "Open mall Kaá Square integrado"], infrastructure: leisure,
    photos: ["/lancamentos/be-garden-kaa-square/1.webp", "/lancamentos/be-garden-kaa-square/2.webp", "/lancamentos/be-garden-kaa-square/3.webp", "/lancamentos/be-garden-kaa-square/4.webp", "/lancamentos/be-garden-kaa-square/5.webp", "/lancamentos/be-garden-kaa-square/6.webp", "/lancamentos/be-garden-kaa-square/7.webp", "/lancamentos/be-garden-kaa-square/8.webp", "/lancamentos/be-garden-kaa-square/9.webp", "/lancamentos/be-garden-kaa-square/10.webp", "/lancamentos/be-garden-kaa-square/11.webp", "/lancamentos/be-garden-kaa-square/12.webp", "/lancamentos/be-garden-kaa-square/13.webp", "/lancamentos/be-garden-kaa-square/14.webp", "/lancamentos/be-garden-kaa-square/15.webp", "/lancamentos/be-garden-kaa-square/16.webp", "/lancamentos/be-garden-kaa-square/17.webp", "/lancamentos/be-garden-kaa-square/18.webp", "/lancamentos/be-garden-kaa-square/19.webp", "/lancamentos/be-garden-kaa-square/20.webp", "/lancamentos/be-garden-kaa-square/21.webp", "/lancamentos/be-garden-kaa-square/22.webp", "/lancamentos/be-garden-kaa-square/23.webp", "/lancamentos/be-garden-kaa-square/24.webp"],
    builder: "BE — A Moradia do Futuro", deliveryDate: "Previsão de entrega: janeiro de 2027",
    availability: "Disponível", featured: false, createdAt: "2027-01-01", updatedAt: "2027-01-01",
  },
  {
    id: "lanc-be-sao-paulo", slug: "be-sao-paulo", reference: "BE-SAO-PAULO", category: "Lançamentos", type: "Studio",
    title: "BE São Paulo — studios e lofts na Zona 07",
    description: "Studios e lofts de 26,39 a 28,86 m² na Av. São Paulo, 75, Zona 07. Empreendimento da BE — A Moradia do Futuro, com lazer completo e áreas compartilhadas. Obra iniciada em maio de 2025 (25% concluída), com previsão de entrega em maio de 2028. Incorporação registrada sob o nº 3145308. Valores a partir de, conforme tabela atualizada em 01/12/2026; disponibilidade e condições confirmadas no atendimento.",
    price: 399000, priceLabel: "A partir de R$ 399.000",
    city: "Maringá", neighborhood: "Zona 07", coordinates: { latitude: -23.41337, longitude: -51.93267 }, bedrooms: 1, parkingSpaces: 1,
    privateArea: 26.39, area: "26,39 a 28,86 m²", stage: "Em obras",
    features: ["Studios e lofts", "1 dormitório", "1 vaga"], infrastructure: leisure,
    photos: ["/lancamentos/be-sao-paulo/1.webp", "/lancamentos/be-sao-paulo/2.webp", "/lancamentos/be-sao-paulo/3.webp", "/lancamentos/be-sao-paulo/4.webp", "/lancamentos/be-sao-paulo/5.webp", "/lancamentos/be-sao-paulo/6.webp", "/lancamentos/be-sao-paulo/7.webp", "/lancamentos/be-sao-paulo/8.webp", "/lancamentos/be-sao-paulo/9.webp", "/lancamentos/be-sao-paulo/10.webp", "/lancamentos/be-sao-paulo/11.webp", "/lancamentos/be-sao-paulo/12.webp", "/lancamentos/be-sao-paulo/13.webp", "/lancamentos/be-sao-paulo/14.webp", "/lancamentos/be-sao-paulo/15.webp", "/lancamentos/be-sao-paulo/16.webp", "/lancamentos/be-sao-paulo/17.webp"],
    builder: "BE — A Moradia do Futuro", deliveryDate: "Previsão de entrega: maio de 2028",
    availability: "Disponível", featured: false, createdAt: "2027-01-01", updatedAt: "2027-01-01",
  },
  {
    id: "lanc-be-bonifacio", slug: "be-bonifacio", reference: "BE-BONIFACIO", category: "Lançamentos", type: "Studio",
    title: "BE Bonifácio — studios e studios duplos na Praça José de Bonifácio",
    description: "Studios de 33,34 a 34,52 m² e studios duplos de 67,15 a 68,04 m² na Praça José de Bonifácio, 120, Zona 01. Empreendimento da BE — A Moradia do Futuro, com lazer completo e áreas compartilhadas. Obra 39% concluída, com previsão de entrega em julho de 2028. Incorporação registrada sob o nº 313504. Valores a partir de, conforme tabela atualizada em 01/12/2026; disponibilidade e condições confirmadas no atendimento.",
    price: 399000, priceLabel: "A partir de R$ 399.000",
    city: "Maringá", neighborhood: "Zona 01", coordinates: { latitude: -23.42055, longitude: -51.94753 }, bedrooms: 1, parkingSpaces: 1,
    privateArea: 33.34, area: "33,34 a 68,04 m²", stage: "Em obras",
    features: ["Studios e studios duplos", "1 a 2 dormitórios", "1 vaga"], infrastructure: leisure,
    photos: ["/lancamentos/be-bonifacio/1.webp", "/lancamentos/be-bonifacio/2.webp", "/lancamentos/be-bonifacio/3.webp", "/lancamentos/be-bonifacio/4.webp", "/lancamentos/be-bonifacio/5.webp", "/lancamentos/be-bonifacio/6.webp", "/lancamentos/be-bonifacio/7.webp", "/lancamentos/be-bonifacio/8.webp", "/lancamentos/be-bonifacio/9.webp", "/lancamentos/be-bonifacio/10.webp", "/lancamentos/be-bonifacio/11.webp", "/lancamentos/be-bonifacio/12.webp", "/lancamentos/be-bonifacio/13.webp", "/lancamentos/be-bonifacio/14.webp", "/lancamentos/be-bonifacio/15.webp", "/lancamentos/be-bonifacio/16.webp", "/lancamentos/be-bonifacio/17.webp", "/lancamentos/be-bonifacio/18.webp", "/lancamentos/be-bonifacio/19.webp", "/lancamentos/be-bonifacio/20.webp", "/lancamentos/be-bonifacio/21.webp", "/lancamentos/be-bonifacio/22.webp", "/lancamentos/be-bonifacio/23.webp", "/lancamentos/be-bonifacio/24.webp", "/lancamentos/be-bonifacio/25.webp", "/lancamentos/be-bonifacio/26.webp", "/lancamentos/be-bonifacio/27.webp"],
    builder: "BE — A Moradia do Futuro", deliveryDate: "Previsão de entrega: julho de 2028",
    availability: "Disponível", featured: false, createdAt: "2027-01-01", updatedAt: "2027-01-01",
  },
];
