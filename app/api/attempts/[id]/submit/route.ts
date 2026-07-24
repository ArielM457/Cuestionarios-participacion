import { NextResponse } from "next/server";
import { submitAttempt, type SubmittedAnswer } from "@/lib/queries";
import { errorMessage } from "@/lib/errors";

export const dynamic = "force-dynamic";

type RawResponse = { question_id?: unknown; option_ids?: unknown; option_id?: unknown };

/** Entrega el intento. Body: { responses: [{ question_id, option_ids: [] }] } */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json().catch(() => ({}));
  const raw: RawResponse[] = Array.isArray(body.responses) ? body.responses : [];

  const responses: SubmittedAnswer[] = raw
    .filter((r): r is RawResponse & { question_id: string } => typeof r?.question_id === "string")
    .map((r) => {
      // aceptamos option_ids (nuevo) y option_id (por si queda algun cliente viejo)
      let ids: string[] = [];
      if (Array.isArray(r.option_ids)) {
        ids = r.option_ids.filter((id): id is string => typeof id === "string");
      } else if (typeof r.option_id === "string") {
        ids = [r.option_id];
      }
      return { question_id: r.question_id, option_ids: ids };
    });

  try {
    const result = await submitAttempt(params.id, responses);
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: errorMessage(e, "No pudimos guardar tus respuestas.") },
      { status: 500 }
    );
  }
}
