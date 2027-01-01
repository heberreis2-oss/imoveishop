"use client";
export default function PropertyError({reset}:{reset:()=>void}){return <main className="not-found"><p className="eyebrow">Catálogo temporariamente indisponível</p><h1>Não foi possível consultar os imóveis.</h1><p>Tente novamente. Se o problema persistir, fale com Heber Reis pelo WhatsApp.</p><button onClick={reset}>Tentar novamente</button></main>}
