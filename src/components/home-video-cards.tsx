"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

export type HomeVideoCard = {
  position: 1 | 2 | 3;
  src?: string;
  poster: string;
  eyebrow: string;
  title: string;
};

export function HomeVideoCards({ cards }: { cards: HomeVideoCard[] }) {
  const refs = useRef<Array<HTMLVideoElement | null>>([]);
  const [audible, setAudible] = useState<number | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting) void video.play().catch(() => undefined);
        else video.pause();
      }
    }, { threshold: 0.2 });
    refs.current.forEach((video) => video && observer.observe(video));
    return () => observer.disconnect();
  }, []);

  function toggleAudio(position: number) {
    const next = audible === position ? null : position;
    refs.current.forEach((video, index) => { if (video) video.muted = next !== cards[index]?.position; });
    setAudible(next);
  }

  return cards.map((card, index) => (
    <article key={card.position}>
      <video
        ref={(element) => { refs.current[index] = element; }}
        src={card.src}
        poster={card.poster}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={`Vídeo institucional: ${card.title}`}
      />
      <div><small>{card.eyebrow}</small><h2>{card.title}</h2></div>
      <button type="button" onClick={() => toggleAudio(card.position)} disabled={!card.src} aria-label={audible === card.position ? `Silenciar ${card.title}` : `Ativar áudio de ${card.title}`}>
        {audible === card.position ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
      </button>
    </article>
  ));
}
