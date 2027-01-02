"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Building2, ChevronLeft, ExternalLink, HardHat, Home, LogOut, Menu, Settings, Video, X } from "lucide-react";
import { logoutAction } from "@/app/admin/actions";

const navigation = [
  { href: "/admin", label: "Visão geral", icon: Home, available: true },
  { href: "/admin/imoveis", label: "Meus imóveis", icon: Building2, available: true },
  { href: "/admin/lancamentos", label: "Lançamentos", icon: HardHat, available: true },
  { href: "/admin/videos-home", label: "Vídeos da página inicial", icon: Video, available: true },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings, available: true },
];

export function AdminShell({ children, email }: { children: ReactNode; email?: string }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className={`admin-shell${collapsed ? " is-collapsed" : ""}${mobileOpen ? " is-mobile-open" : ""}`}>
      <aside className="admin-sidebar" aria-label="Navegação administrativa">
        <div className="admin-sidebar-brand">
          <Image src="/brand/logo-hr.png" width={62} height={62} alt="Monograma HR" priority />
          <span><strong>Heber Reis</strong><small>Painel imobiliário</small></span>
          <button className="admin-mobile-close" onClick={() => setMobileOpen(false)} aria-label="Fechar menu"><X /></button>
        </div>
        <nav>
          {navigation.map(({ href, label, icon: Icon, available }) => {
            const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} title={collapsed ? label : undefined} onClick={() => setMobileOpen(false)}><Icon /><span>{label}</span>{!available && <small>Em breve</small>}</Link>;
          })}
        </nav>
        <div className="admin-sidebar-footer">
          <Link href="/" target="_blank"><ExternalLink /><span>Visualizar site</span></Link>
          <form action={logoutAction}><button type="submit"><LogOut /><span>Sair</span></button></form>
          <button className="admin-collapse" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expandir menu" : "Recolher menu"}><ChevronLeft /><span>Recolher menu</span></button>
        </div>
      </aside>
      <button className="admin-sidebar-backdrop" aria-label="Fechar menu" onClick={() => setMobileOpen(false)} />
      <div className="admin-workspace">
        <header className="admin-topbar">
          <button className="admin-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Abrir menu"><Menu /></button>
          <div><span>Administração</span><strong>{email ?? "Administrador autorizado"}</strong></div>
          <span className="admin-secure-session"><i /> Sessão protegida</span>
        </header>
        {children}
      </div>
    </div>
  );
}
