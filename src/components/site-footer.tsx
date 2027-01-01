import Image from "next/image";
import Link from "next/link";
import { MessageCircle } from "lucide-react";

const whatsapp = "https://wa.me/5544999569637";
const sellProperty = `${whatsapp}?text=Olá%2C%20Heber!%20Quero%20conversar%20sobre%20a%20venda%20de%20um%20imóvel.`;

export function SiteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="shell footer-top">
        <div className="footer-brand">
          <Image src="/brand/Monograma Dourado HR com Swoosh Curvo.png" alt="" width={1536} height={1024} />
          <span>
            <strong>Heber Reis</strong>
            <small>Corretor de Imóveis</small>
          </span>
        </div>

        <div className="footer-column footer-professional">
          <small>INFORMAÇÕES PROFISSIONAIS</small>
          <strong>Heber Reis — Corretor de Imóveis</strong>
          <p>CRECI-PR 55693</p>
          <p>Maringá — Paraná</p>
          <p>Atendimento em Maringá e região</p>
          <a href="tel:+5544999569637">WhatsApp: (44) 99956-9637</a>
          <a href="mailto:heber.reis@yahoo.com.br">heber.reis@yahoo.com.br</a>
        </div>

        <nav className="footer-column footer-navigation" aria-label="Navegação do rodapé">
          <small>NAVEGAÇÃO</small>
          <Link href="/#inicio">Início</Link>
          <Link href="/imoveis">Imóveis</Link>
          <Link href="/lancamentos">Lançamentos</Link>
          <Link href="/#sobre">Sobre</Link>
          <a href={sellProperty}>Venda seu imóvel</a>
          <a href={whatsapp}>Contato</a>
          <Link href="/politica-de-privacidade">Política de Privacidade</Link>
          <Link href="/termos-de-uso">Termos de Uso</Link>
        </nav>

        <div className="footer-column footer-social">
          <small>REDES SOCIAIS</small>
          <a href="https://www.instagram.com/oheberreis" target="_blank" rel="noopener noreferrer">
            <InstagramMark /> Instagram
          </a>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden="true" /> WhatsApp
          </a>
        </div>
      </div>

      <div className="shell footer-bottom">
        <p>© {currentYear} Heber Reis — Corretor de Imóveis. CRECI-PR 55693. Todos os direitos reservados.</p>
        <p className="footer-disclaimer">Valores e disponibilidades dos imóveis estão sujeitos a alterações sem aviso prévio. Imagens ilustrativas, quando identificadas.</p>
      </div>
    </footer>
  );
}

function InstagramMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.4" cy="6.7" r="1" fill="currentColor" stroke="none" /></svg>;
}
