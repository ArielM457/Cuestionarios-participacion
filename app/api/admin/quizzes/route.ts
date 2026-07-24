import { NextResponse } from "next/server";
import { createQuiz, listQuizzes } from "@/lib/queries";
import type { QuizDraft } from "@/lib/types";
import { errorMessage } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  const quizzes = await listQuizzes();
  return NextResponse.json({ quizzes });
}

export async function POST(request: Request) {
  let draft: QuizDraft;
  try {
    draft = await request.json();
  } catch {
    return NextResponse.json({ error: "El cuerpo del pedido no es JSON valido." }, { status: 400 });
  }

  try {
    const result = await createQuiz(draft);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ quiz: result.quiz }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { error: errorMessage(e, "No pudimos guardar el cuestionario.") },
      { status: 500 }
    );
  }
}
