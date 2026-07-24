import { NextResponse } from "next/server";
import { deleteQuiz, getQuizFull, reopenForCohort, setPublished, updateQuiz } from "@/lib/queries";
import type { QuizDraft } from "@/lib/types";
import { errorMessage } from "@/lib/errors";

export const dynamic = "force-dynamic";

type Params = { params: { id: string } };

export async function GET(_request: Request, { params }: Params) {
  const quiz = await getQuizFull(params.id);
  if (!quiz) return NextResponse.json({ error: "No existe ese cuestionario." }, { status: 404 });
  return NextResponse.json({ quiz });
}

export async function PUT(request: Request, { params }: Params) {
  let draft: QuizDraft;
  try {
    draft = await request.json();
  } catch {
    return NextResponse.json({ error: "El cuerpo del pedido no es JSON valido." }, { status: 400 });
  }

  try {
    const result = await updateQuiz(params.id, draft);
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ quiz: result.quiz });
  } catch (e) {
    return NextResponse.json(
      { error: errorMessage(e, "No pudimos actualizar el cuestionario.") },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const body = await request.json().catch(() => ({}));

  // reabrir para otra cohorte
  if (typeof body.cohort === "string") {
    const result = await reopenForCohort(params.id, body.cohort);
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  // publicar / despublicar
  if (typeof body.is_published === "boolean") {
    await setPublished(params.id, body.is_published);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Nada que actualizar." }, { status: 400 });
}

export async function DELETE(_request: Request, { params }: Params) {
  await deleteQuiz(params.id);
  return NextResponse.json({ ok: true });
}
