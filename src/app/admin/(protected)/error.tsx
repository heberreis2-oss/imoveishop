"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return <main className="admin-main"><section className="admin-coming-soon" role="alert"><AlertTriangle /><p className="eyebrow">Falha de conexão</p><h2>Não foi possível carregar o painel</h2><p>A sessão permanece protegida. Verifique a conexão com o Supabase e tente novamente.</p><button onClick={reset}><RotateCcw /> Tentar novamente</button></section></main>;
}
