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
  });

  return cached;
}
