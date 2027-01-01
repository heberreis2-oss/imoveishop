import Link from "next/link";
export default function NotFound(){return <main className="not-found"><p className="eyebrow">Imóvel não encontrado</p><h1>Esta referência não está disponível.</h1><p>O imóvel pode ter sido removido ou o endereço informado está incorreto.</p><Link href="/imoveis">Voltar ao catálogo</Link></main>}
