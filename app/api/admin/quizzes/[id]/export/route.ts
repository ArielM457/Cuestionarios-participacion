import { NextResponse } from "next/server";
import { getQuizExportData } from "@/lib/queries";
import { toCsv } from "@/lib/csv";
import { formatDate, safeFilename } from "@/lib/utils";
import { errorMessage } from "@/lib/errors";

export const dynamic = "force-dynamic";

function truncate(text: string, max = 60): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const cohort = new URL(request.url).searchParams.get("cohort") || undefined;

  try {
    const data = await getQuizExportData(params.id, cohort);
    if (!data) {
      return NextResponse.json({ error: "No existe ese cuestionario." }, { status: 404 });
    }

    const headers = [
      "Nombre",
      "Email",
      "Cohorte",
      "Puntaje",
      "Total",
      "Porcentaje",
      "Entregado",
      ...data.questions.map((q, i) => `P${i + 1}: ${truncate(q.prompt)}`),
    ];

    const rows = data.rows.map((row) => {
      const percentage = row.total ? Math.round((row.score / row.total) * 100) : 0;
      return [
        row.student_name,
        row.student_email,
        row.cohort,
        String(row.score),
        String(row.total),
        `${percentage}%`,
        formatDate(row.submitted_at),
        ...data.questions.map((q) => row.answers.get(q.id) ?? "Sin responder"),
      ];
    });

    const csv = toCsv(headers, rows);
    const filename = safeFilename(
      `${data.quiz.title} - ${cohort ?? "todas las cohortes"}`,
      "csv"
    );

    // BOM al inicio: sin esto Excel en Windows muestra mal las tildes/enies
    const BOM = String.fromCharCode(0xfeff);
    return new NextResponse(BOM + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: errorMessage(e, "No pudimos exportar los resultados.") },
      { status: 500 }
    );
  }
}
