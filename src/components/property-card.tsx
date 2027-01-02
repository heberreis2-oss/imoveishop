import Image from "next/image";
import { Bath, BedDouble, MapPin, Ruler } from "lucide-react";
import type { Property } from "@/data/properties";

export function PropertyCard({ property, wide = false, showBuilder = false }: { property: Property; wide?: boolean; showBuilder?: boolean }) {
  return (
    <article className={`property-card ${wide ? "property-card-wide" : ""}`}>
      <div className="property-image">
        <Image src={property.photos[0]??"/images/property-placeholder.svg"} alt={`Imagem de ${property.title}`} fill sizes={wide ? "(max-width: 800px) 100vw, 50vw" : "(max-width: 800px) 100vw, 33vw"} />
        {property.isDemo && <span className="demo-badge">Demonstração fictícia</span>}
        <span className="category-badge">{property.category}</span>
      </div>
      <div className="property-content">
        <p className="property-location"><MapPin size={15} />{property.neighborhood} · {property.city}</p>
        {showBuilder && property.builder ? <p className="property-builder">{property.builder}</p> : null}
        <h3>{property.title}</h3>
        <div className="property-meta">
          {property.bedrooms && <span><BedDouble size={17} />{property.bedrooms} dormitórios</span>}
          {property.bathrooms && <span><Bath size={17} />{property.bathrooms} banheiros</span>}
          <span><Ruler size={17} />{property.area}</span>
        </div>
        <div className="property-footer"><strong>{property.priceLabel}</strong><span>Visualizar detalhes</span></div>
      </div>
    </article>
  );
}
