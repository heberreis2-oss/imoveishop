"use client";

import Link from "next/link";
import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PropertyCard } from "@/components/property-card";
import type { Property } from "@/data/properties";
import styles from "./home-launches-carousel.module.css";

export function HomeLaunchesCarousel({ items }: { items: Property[] }) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({ left: direction * track.clientWidth * 0.85, behavior: "smooth" });
  };

  return (
    <div className={styles.carousel}>
      <button
        type="button"
        className={`${styles.arrow} ${styles.arrowLeft}`}
        onClick={() => scroll(-1)}
        aria-label="Ver lançamentos anteriores"
      >
        <ChevronLeft aria-hidden="true" />
      </button>
      <div className={styles.track} ref={trackRef} aria-label="Lançamentos das construtoras">
        {items.map((property) => (
          <Link
            className={styles.cardLink}
            href={`/imoveis/${property.slug}`}
            key={property.id}
            aria-label={`Ver detalhes de ${property.title}`}
          >
            <PropertyCard property={property} showBuilder />
          </Link>
        ))}
      </div>
      <button
        type="button"
        className={`${styles.arrow} ${styles.arrowRight}`}
        onClick={() => scroll(1)}
        aria-label="Ver próximos lançamentos"
      >
        <ChevronRight aria-hidden="true" />
      </button>
    </div>
  );
}
