import Image from "next/image";
import Link from "next/link";
import { Eye } from "lucide-react";
import { AddLaunchForm } from "@/components/admin/add-launch-form";
import { LaunchOverrideControls } from "@/components/admin/launch-override-controls";
import { ManualLaunchControls } from "@/components/admin/manual-launch-controls";
import { listAdminLaunches, listManualLaunches, type AdminLaunchItem, type AdminManualLaunchItem } from "@/lib/admin-launches";

export const metadata = { title: "Lançamentos — Administração", robots: { index: false, follow: false } };

// Mesma ordem e normalização de construtoras da página pública /lancamentos.
const builderOrder = ["BE", "Wegg", "PRC Aruna", "TRB", "OG3", "Evense", "HCR"];

function builderGroupName(rawBuilder: string): string {
  const raw = rawBuilder.trim();
  if (!raw) return "Outras construtoras";
  if (raw.startsWith("BE")) return "BE";
  if (raw.startsWith("PRC")) return "PRC Aruna";
  return raw;
}

function builderGroup(item: AdminLaunchItem): string {
  return builderGroupName(item.effective.builder ?? "");
}

export default async function AdminLaunchesPage() {
  const [items, manualItems] = await Promise.all([listAdminLaunches(), listManualLaunches()]);
  const byBuilder = new Map<string, AdminLaunchItem[]>();
  for (const item of items) {
    const name = builderGroup(item);
    byBuilder.set(name, [...(byBuilder.get(name) ?? []), item]);
  }
  const manualByBuilder = new Map<string, AdminManualLaunchItem[]>();
  for (const item of manualItems) {
    const name = builderGroupName(item.builder);
    manualByBuilder.set(name, [...(manualByBuilder.get(name) ?? []), item]);
  }
  const allBuilders = new Set([...byBuilder.keys(), ...manualByBuilder.keys()]);
  const ordered = builderOrder.filter((name) => allBuilders.has(name));
  const rest = [...allBuilders].filter((name) => !builderOrder.includes(name)).sort();
  const groups = [...ordered, ...rest].map((name) => ({
    name,
    items: byBuilder.get(name) ?? [],
    manualItems: manualByBuilder.get(name) ?? [],
  }));
  const total = items.length + manualItems.length;
  const hiddenCount = items.filter((item) => item.hidden).length + manualItems.filter((item) => !item.published).length;

  return (
    <main className="admin-main">
      <header className="admin-page-heading">
        <div>
          <p className="eyebrow">Empreendimentos das construtoras</p>
          <h1>Lançamentos</h1>
          <p>
            {total} lançamentos cadastrados{hiddenCount ? `, ${hiddenCount} fora do site` : ""}. Edite nome,
            construtora, preço e descrição, ou remova do site e recoloque quando quiser — vale na hora.
            Para um empreendimento novo, use o botão da construtora ou o daqui de cima, se ela ainda não estiver na lista.
          </p>
        </div>
        <AddLaunchForm />
      </header>

      {groups.map((group) => (
        <section key={group.name} className="admin-launch-group" aria-label={`Lançamentos ${group.name}`}>
          <div className="admin-launch-group-head">
            <h2>{group.name} <span>({group.items.length + group.manualItems.length})</span></h2>
            <AddLaunchForm builder={group.name} />
          </div>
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
                {group.manualItems.map((item) => (
                  <tr key={item.id} data-hidden={!item.published || undefined}>
                    <td>
                      <span className="admin-launch-name">
                        {item.photoUrl && (
                          // Foto do Storage com URL assinada temporária.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.photoUrl} alt="" width={72} height={48} />
                        )}
                        <span>
                          <strong>{item.title}</strong>
                          <span>{item.reference} · /imoveis/{item.slug} · adicionado por você</span>
                        </span>
                      </span>
                    </td>
                    <td>{item.neighborhood}</td>
                    <td>{item.priceLabel}</td>
                    <td>{item.stage}</td>
                    <td>
                      <span className="admin-status-pill" data-status={item.published ? "published" : "archived"}>
                        {item.published ? "No site" : "Fora do site"}
                      </span>
                    </td>
                    <td>
                      <div className="admin-launch-actions">
                        {item.published && (
                          <Link href={`/imoveis/${item.slug}`} target="_blank" title="Ver no site" aria-label={`Ver ${item.title} no site`}>
                            <Eye />
                          </Link>
                        )}
                        <ManualLaunchControls id={item.id} title={item.title} published={item.published} />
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
