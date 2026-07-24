import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Cliente de Supabase para usar SOLO en el servidor (route handlers y server
// components). Usa la service_role key, que ignora RLS.
//
// Nunca importes este archivo desde un componente con "use client":
// la key quedaria expuesta en el bundle del navegador.

let cached: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Faltan variables de entorno de Supabase. Copia .env.example a .env.local y llena " +
        "NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  cached = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      // supabase-js hace sus peticiones con fetch(), y en Vercel Next.js
      // intercepta ese fetch global y por defecto LO CACHEA (Data Cache).
      // `dynamic = "force-dynamic"` en la pagina no alcanza a evitarlo de
      // forma confiable ahi: vimos en produccion que borrar/publicar un
      // cuestionario no se reflejaba porque la consulta seguia devolviendo
      // la respuesta guardada de la primera vez. Forzamos no-store aqui,
      // en el propio fetch, para que nunca se guarde pase lo que pase en
      // la config de la pagina.
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });

  return cached;
}
