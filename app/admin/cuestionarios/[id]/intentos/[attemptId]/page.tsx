import Link from "next/link";
import { notFound } from "next/navigation";
import { getAttemptResult } from "@/lib/queries";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AttemptDetailPage({
  params,
  searchParams,
}: {
  params: { id: string; attemptId: string };
  searchParams: { cohort?: string };
}) {
  const result = await getAttemptResult(params.attemptId);
  if (!result) notFound();

  const { attempt, quiz, questions } = result;
  const pct = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;

  const backHref = searchParams.cohort
    ? `/admin/cuestionarios/${params.id}?cohort=${encodeURIComponent(searchParams.cohort)}`
    : `/admin/cuestionarios/${params.id}`;

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={backHref}
        className="text-sm text-ink-500 hover:text-ink-900 hover:underline"
      >
        ← {quiz.title}
      </Link>

      <header className="card mt-3 flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight">{attempt.student_name}</h1>
          <p className="mt-1 text-sm text-ink-500">{attempt.student_email}</p>
          <p className="mt-0.5 flex items-center gap-2 text-sm text-ink-500">
            <span className="badge bg-ink-100 text-ink-600">{attempt.cohort}</span>
            Entregado el {formatDate(attempt.submitted_at)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold tabular-nums">
            {attempt.score}
            <span className="text-xl text-ink-400">/{attempt.total}</span>
          </p>
          <p className="text-sm text-ink-500">{pct}% correcto</p>
        </div>
      </header>

      <ol className="mt-6 space-y-3">
        {questions.map((q) => {
          const selectedIds = new Set(q.selected_option_ids);
          const selectedLabels = q.options.filter((o) => selectedIds.has(o.id)).map((o) => o.label);
          const correctLabels = q.options.filter((o) => o.is_correct).map((o) => o.label);

          return (
            <li
              key={q.question_id}
              className={`card border-l-4 p-5 ${
                q.is_correct ? "border-l-success-500" : "border-l-danger-500"
              }`}
            >
              <p className="font-medium leading-snug">
                <span className="mr-2 text-ink-400">{q.position}.</span>
                {q.prompt}
                {q.is_multiple && (
                  <span className="ml-2 align-middle text-xs font-bold text-ink-400">
                    (varias respuestas)
                  </span>
                )}
              </p>

              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0 text-ink-500">Su respuesta</dt>
                  <dd
                    className={
                      q.is_correct ? "font-semibold text-success-700" : "font-semibold text-danger-700"
                    }
                  >
                    {selectedLabels.length ? selectedLabels.join(", ") : "Sin responder"}
                  </dd>
                </div>
                {!q.is_correct && (
                  <div className="flex gap-2">
                    <dt className="w-32 shrink-0 text-ink-500">
                      {correctLabels.length > 1 ? "Correctas" : "Correcta"}
                    </dt>
                    <dd className="font-semibold text-success-700">
                      {correctLabels.length ? correctLabels.join(", ") : "—"}
                    </dd>
                  </div>
                )}
              </dl>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
