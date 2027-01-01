import "server-only";
import { createServerAuthClient } from "@/lib/supabase/server";

export async function consumeGeocodeRateLimit() {
  const supabase = await createServerAuthClient();
  const { data, error } = await supabase.rpc("consume_geocode_rate_limit");

  if (error) throw new Error("Não foi possível verificar o limite de consultas.", { cause: error });
  return data === true;
}
