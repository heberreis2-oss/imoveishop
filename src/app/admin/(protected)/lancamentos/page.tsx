import Image from "next/image";
import Link from "next/link";
import { Eye } from "lucide-react";
import { LaunchOverrideControls } from "@/components/admin/launch-override-controls";
import { listAdminLaunches, type AdminLaunchItem } from "@/lib/admin-launches";

export const metadata = { title: "Lançamentos — Administração", robots: { index: false, follow: false } };

// Mesma ordem e normalização de construtoras da página pública /lancamentos.
const builderOrder = ["BE", "Wegg", "PRC Aruna", "TRB", "OG3", "Evense", "HCR"];

function builderGroup(item: AdminLaunchItem): string {
  const raw = (item.effective.builder ?? "").trim();
  if (!raw) return "Outras construtoras";
  if (raw.startsWith("BE")) return "BE";
  if (raw.startsWith("PRC")) return "PRC Aruna";
  return raw;
}

export default async function AdminLaunchesPage() {
  const items = await listAdminLaunches();
  const byBuilder = new Map<string, AdminLaunchItem[]>();
  for (const item of items) {
    const name = builderGroup(item);
    byBuilder.set(name, [...(byBuilder.get(name) ?? []), item]);
  }
  const ordered = builderOrder.filter((name) => byBuilder.has(name));
  const rest = [...byBuilder.keys()].filter((name) => !builderOrder.includes(name)).sort();
  const groups = [...ordered, ...rest].map((name) => ({ name, items: byBuilder.get(name) ?? [] }));
  const hiddenCount = items.filter((item) => item.hidden).length;

  return (
    <main className="admin-main">
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow">Empreendimentos das construtoras</p>
          <h1>Lançamentos</h1>
          <p>
            {items.length} lançamentos cadastrados{hiddenCount ? `, ${hiddenCount} fora do site` : ""}. Edite nome,
            construtora, preço e descrição, ou remova do site e recoloque quando quiser — vale na hora.
          </p>
        </div>
      </header>

      {groups.map((group) => (
        <section key={group.name} className="admin-launch-group" aria-label={`Lançamentos ${group.name}`}>
          <h2>{group.name} <span>({group.items.length})</span></h2>
          <div className="admin-property-table-wrap">
            <table className="admin-property-table admin-launch-table">
              <thead>
                <tr><th>Empreendimento</th><th>Bairro</th><th>Preço</th><th>Etapa</th><th>Status</th><th>Ações</th></tr>
              </thead>
              <tbody>
                {group.items.map((item) => (
                  <tr key={item.original.slug} data-hidden={item.hidden || undefined}>
                    <td>
                      <span className="admin-launch-name">
                        {item.effective.photos[0] && (
                          <Image src={item.effective.photos[0]} alt="" width={72} height={48} />
                        )}
                        <span>
                          <strong>{item.effective.title}</strong>
                          <span>{item.original.reference} · /imoveis/{item.original.slug}</span>
                        </span>
                      </span>
                    </td>
                    <td>{item.effective.neighborhood}</td>
                    <td>{item.effective.priceLabel}</td>
                    <td>{item.effective.stage}</td>
                    <td>
                      <span className="admin-status-pill" data-status={item.hidden ? "archived" : "published"}>
                        {item.hidden ? "Fora do site" : "No site"}
                      </span>
                      {item.edited && <small>Editado por você</small>}
                    </td>
                    <td>
                      <div className="admin-launch-actions">
                        {!item.hidden && (
                          <Link href={`/imoveis/${item.original.slug}`} target="_blank" title="Ver no site" aria-label={`Ver ${item.effective.title} no site`}>
                            <Eye />
                          </Link>
                        )}
                        <LaunchOverrideControls
                          slug={item.original.slug}
                          title={item.effective.title}
                          builder={item.effective.builder ?? ""}
                          description={item.effective.description}
                          price={item.effective.price}
                          hidden={item.hidden}
                          edited={item.edited}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </main>
  );
}
