import type { Property } from "@/data/properties";
import { PropertyInformationList } from "@/components/property-information-list";
import { propertyInformationSections } from "@/lib/property-information";

export function PropertyInformationSections({ property }: { property: Property }) {
  const sections = propertyInformationSections(property);
  return <div className="property-information-sections">
    {sections.find(section=>section.key==="highlights")&&<PropertyInformationList title="Cômodos e características" items={sections.find(section=>section.key==="highlights")!.items}/>} 
    {property.description&&<section className="property-info-section property-description"><h2>Descrição do imóvel</h2><p>{property.description}</p></section>}
    {property.condominiumDescription&&<section className="property-info-section property-description"><h2>Sobre o condomínio</h2>{property.condominiumName&&<strong>{property.condominiumName}</strong>}<p>{property.condominiumDescription}</p></section>}
    {sections.filter(section=>section.key!=="highlights").map(section=><PropertyInformationList key={section.key} title={section.title} items={section.items}/>)}
    {property.commercialTerms&&<section className="property-info-section property-description"><h2>Condições comerciais</h2><p>{property.commercialTerms}</p></section>}
  </div>;
}
