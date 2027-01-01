import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { Header } from "@/components/header";
import { PropertyCard } from "@/components/property-card";
import { SearchBox } from "@/components/search-box";
import { SiteFooter } from "@/components/site-footer";
import { HomeVideoCards, type HomeVideoCard } from "@/components/home-video-cards";
import { getPublicHomeVideos } from "@/lib/home-videos";
import { propertyRepository } from "@/lib/property-repository";
import { absoluteUrl, serializeJsonLd } from "@/lib/seo";
import { BASE_CITY_OPTIONS, mergeFilterOptions, PROPERTY_TYPE_OPTIONS } from "@/lib/property-filter-options";
import styles from "./home.module.css";

const whatsapp = "https://wa.me/5544999569637?text=Olá%2C%20Heber!%20Gostaria%20de%20conversar%20sobre%20imóveis.";
export const revalidate = 300;

const editorialHighlights = [
  { src: "https://images.unsplash.com/photo-1600607688960-e095ff83135c?auto=format&fit=crop&w=1800&q=88", alt: "Residência contemporânea, imagem arquitetônica ilustrativa" },
  { src: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1800&q=88", alt: "Interior residencial contemporâneo, imagem arquitetônica ilustrativa" },
  { src: "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1800&q=88", alt: "Arquitetura residencial integrada à paisagem, imagem arquitetônica ilustrativa" },
];

export default async function HomePage() {
  const [properties, homeVideos] = await Promise.all([propertyRepository.list({ sort: "recent" }), getPublicHomeVideos()]);
  const featured = properties.filter((property) => property.featured);
  const spotlight = featured[0] ?? properties[0];
  const highlights = (featured.length >= 3 ? featured : properties).slice(0, 3);
  const highlightItems = Array.from({ length: 3 }, (_, index) => {
    const property = highlights[index];
    return property
      ? { href: `/imoveis/${property.slug}`, src: property.photos[0] ?? editorialHighlights[index].src, alt: `Imagem de ${property.title}` }
      : { href: "/imoveis", ...editorialHighlights[index] };
  });
  const catalog = properties.slice(0, 8);
  const searchCities = mergeFilterOptions(BASE_CITY_OPTIONS, properties.map((property) => property.city));
  const searchTypes = mergeFilterOptions(PROPERTY_TYPE_OPTIONS, properties.map((property) => property.type));
  const videoByPosition = new Map(homeVideos.map((video) => [video.position, `/api/home-videos/${video.position}`]));
  const institutionalCards: HomeVideoCard[] = [
    { position: 1, src: videoByPosition.get(1), poster: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=85", eyebrow: "Curadoria imobiliária", title: "Escolhas orientadas pelo seu momento." },
    { position: 2, src: videoByPosition.get(2), poster: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=85", eyebrow: "Maringá e região", title: "Conhecimento local e atendimento próximo." },
    { position: 3, src: videoByPosition.get(3), poster: "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=85", eyebrow: "Heber Reis", title: "Segurança para decidir bem." },
  ];

  return (
    <main className={styles.root}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({
        "@context": "https://schema.org", "@type": "RealEstateAgent", name: "Heber Reis Imóveis",
        url: absoluteUrl("/"), telephone: "+55 44 99956-9637", areaServed: ["Maringá", "Região de Maringá"],
        address: { "@type": "PostalAddress", addressLocality: "Maringá", addressRegion: "PR", addressCountry: "BR" },
        founder: { "@type": "Person", name: "Heber Reis", hasCredential: "CRECI-PR 55693" },
      }) }} />

      <section className={styles.hero} id="inicio">
        <Image className={styles.heroImage} src="/hero-maringa.webp" alt="Vista panorâmica ilustrativa de Maringá com a Catedral à direita" fill preload quality={90} sizes="100vw" />
        <div className={styles.heroVeil} />
        <Header />
        <div className={styles.heroTitle}>
          <h1>O seu lugar no mundo merece uma escolha à altura.</h1>
        </div>
        <div className={styles.heroSearch}><SearchBox cities={searchCities} types={searchTypes} /></div>
        <p className={styles.imageCredit}>Imagem ilustrativa gerada por IA</p>
      </section>

      <section className={styles.mainContent}>
        <div className="shell">
          {spotlight ? (
            <article className={styles.spotlight}>
              <div className={styles.spotlightImage}>
                <Image src={spotlight.photos[0] ?? editorialHighlights[0].src} alt={`Imagem de ${spotlight.title}${spotlight.isDemo ? ", demonstração fictícia" : ""}`} fill sizes="(max-width: 760px) 100vw, 68vw" />
                {spotlight.isDemo && <span>Demonstração fictícia</span>}
              </div>
              <div className={styles.spotlightCard}>
                <p className={styles.eyebrow}>Imóvel em destaque</p>
                <h2>{spotlight.title}</h2>
                <p>{spotlight.description}</p>
                <strong>{spotlight.priceLabel}</strong>
                <ul>
                  {spotlight.bedrooms ? <li>{spotlight.bedrooms} dormitórios</li> : null}
                  {spotlight.parkingSpaces ? <li>{spotlight.parkingSpaces} vagas</li> : null}
                  <li>{spotlight.area}</li>
                </ul>
                <Link href={`/imoveis/${spotlight.slug}`}>Ver detalhes <ArrowRight aria-hidden="true" /></Link>
              </div>
            </article>
          ) : null}

          <section className={styles.highlights} aria-labelledby="highlights-title">
            <h2 id="highlights-title">Destaques</h2>
            <div className={styles.highlightGrid}>
              {highlightItems.map((item) => (
                <Link href={item.href} key={item.src} className={styles.highlightCard} aria-label={item.alt}>
                  <Image src={item.src} alt={item.alt} fill sizes="(max-width: 760px) 100vw, 33vw" />
                </Link>
              ))}
            </div>
          </section>

          <section className={styles.properties} id="imoveis" aria-labelledby="properties-title">
            <div className={styles.sectionTitle}>
              <h2 id="properties-title">Imóveis</h2>
              <Link href="/imoveis">Ver todos</Link>
            </div>
            {catalog.length > 0 ? (
              <div className={styles.propertyGrid}>{catalog.map((property) => <Link className={styles.propertyCardLink} href={`/imoveis/${property.slug}`} key={property.id} aria-label={`Ver detalhes de ${property.title}`}><PropertyCard property={property} /></Link>)}</div>
            ) : (
              <p className={styles.propertiesEmpty}>Nenhum imóvel publicado no momento.</p>
            )}
          </section>

          <section className={styles.editorial} id="sobre" aria-label="Atendimento Heber Reis">
            <HomeVideoCards cards={institutionalCards} />
          </section>
          <a className={styles.profileLink} href={whatsapp} target="_blank" rel="noreferrer">Falar com Heber Reis</a>
        </div>
      </section>

      <section className={styles.footerPremium} aria-label="Mais do que imóveis, novas perspectivas de vida">
        <Image
          className={styles.footerPremiumImage}
          src="/footer-premium.webp"
          alt="Área externa de residência de alto padrão com a frase Mais do que imóveis, novas perspectivas de vida"
          fill
          quality={90}
          sizes="100vw"
        />
      </section>
      <SiteFooter />
      <a className={styles.whatsappFloat} href={whatsapp} target="_blank" rel="noreferrer" aria-label="Conversar com Heber Reis pelo WhatsApp"><MessageCircle /></a>
    </main>
  );
}
