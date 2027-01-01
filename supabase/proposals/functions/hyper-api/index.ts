import { serve } from "https://deno.land/std/http/server.ts";
import { createHyperApiHandler } from "./handler.ts";

serve(createHyperApiHandler({
  getEnv: (name) => Deno.env.get(name),
  fetch,
  logError: (event) => console.error(JSON.stringify(event)),
}));
