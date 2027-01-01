"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const links = [
  ["Início", "/#inicio"],
  ["Imóveis", "/#imoveis"],
  ["Sobre", "/#sobre"],
  ["Venda seu imóvel", "https://wa.me/5544999569637?text=Olá%2C%20Heber!%20Quero%20conversar%20sobre%20a%20venda%20de%20um%20imóvel."],
  ["Lançamentos", "/lancamentos"],
  ["Contato", "https://wa.me/5544999569637"],
];

export function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="site-header">
      <Link className="brand" href="/#inicio" aria-label="Heber Reis — início">
        <Image className="brand-monogram" src="/brand/Monograma Dourado HR com Swoosh Curvo.png" alt="" width={1536} height={1024} preload />
        <span className="brand-identity">
          <strong>Heber Reis</strong>
          <small>Corretor de Imóveis</small>
          <small>CRECI-PR 55693</small>
        </span>
      </Link>
      <div className="header-content">
        <nav className={`main-nav ${open ? "is-open" : ""}`} aria-label="Navegação principal">
          {links.map(([label, href]) => <a key={label} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        </nav>
      </div>
      <button className="menu-button" type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Fechar menu" : "Abrir menu"}>
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}
