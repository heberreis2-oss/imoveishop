import "server-only";
import { createServerAuthClient } from "@/lib/supabase/server";

type RecentProperty = { id: string; title: string; reference_code: string; publication_status: string; created_at: string };
type DashboardResult = { ok: true; total: number; published: number; drafts: number; archived: number; developments: number; recent: RecentProperty[] } | { ok: false };

export async function getAdminDashboard(): Promise<DashboardResult> {
  const supabase = await createServerAuthClient();
  const propertyCount = (status?: "published" | "draft" | "archived") => {
    let query = supabase.from("properties").select("id", { count: "exact", head: true }).eq("is_demo", false);
    if (status) query = query.eq("publication_status", status);
    return query;
  };

  const [total, published, drafts, archived, developments, recent] = await Promise.all([
    propertyCount(), propertyCount("published"), propertyCount("draft"), propertyCount("archived"),
    supabase.from("developments").select("id", { count: "exact", head: true }).eq("is_demo", false),
    supabase.from("properties").select("id,title,reference_code,publication_status,created_at").eq("is_demo", false).order("created_at", { ascending: false }).limit(5),
  ]);

  if ([total, published, drafts, archived, developments, recent].some((result) => result.error)) return { ok: false };
  return { ok: true, total: total.count ?? 0, published: published.count ?? 0, drafts: drafts.count ?? 0, archived: archived.count ?? 0, developments: developments.count ?? 0, recent: (recent.data ?? []) as RecentProperty[] };
}
