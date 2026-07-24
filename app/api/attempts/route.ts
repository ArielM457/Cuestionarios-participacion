import { NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { startAttempt } from "@/lib/queries";
import { isValidEmail } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Inicia un intento. Body: { slug, name, email } */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const slug = String(body.slug ?? "").trim();
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();

  if (!slug) return NextResponse.json({ error: "Falta el cuestionario." }, { status: 400 });
  if (name.length < 2) {
    return NextResponse.json({ error: "Escribe tu nombre completo." }, { status: 400 });
  }
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Ese email no parece valido." }, { status: 400 });
  }

  const db = getSupabase();
  const { data: quiz } = await db
    .from("quizzes")
    .select("id, is_published, cohort")
    .eq("slug", slug)
    .maybeSingle();

  if (!quiz) return NextResponse.json({ error: "No encontramos ese cuestionario." }, { status: 404 });
  if (!quiz.is_published) {
    return NextResponse.json({ error: "Este cuestionario todavia no esta abierto." }, { status: 403 });
  }

  // la cohorte se toma del cuestionario, no de la alumna: es la que la
  // facilitadora dejo abierta ahora mismo
  const attempt = await startAttempt(quiz.id, name, email, quiz.cohort);
  return NextResponse.json({ attemptId: attempt.id, startedAt: attempt.started_at }, { status: 201 });
}
