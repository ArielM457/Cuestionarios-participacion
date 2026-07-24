import Link from "next/link";
import { notFound } from "next/navigation";
import { getAttemptResult } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ResultPage({
  params,
}: {
  params: { slug: string; attemptId: string };
}) {
  const result = await getAttemptResult(params.attemptId);
  if (!result) notFound();

  const { attempt, quiz, questions } = result;
  const percentage = attempt.total ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const wrong = questions.filter((q) => !q.is_correct);

  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      {/* Resumen */}
      <section className="card p-7 text-center">
        <p className="eyebrow">{quiz.certification}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">{quiz.title}</h1>
        <p className="mt-1 text-sm text-ink-500">
          {quiz.session} · {attempt.student_name}
        </p>

        <div className="mt-6">
          <p className="text-5xl font-bold tabular-nums">
            {attempt.score}
            <span className="text-2xl font-semibold text-ink-400">/{attempt.total}</span>
          </p>
          <p className="mt-1 text-ink-600">{percentage}% de respuestas correctas</p>
        </div>

        <div className="mx-auto mt-5 h-2 w-full max-w-sm overflow-hidden rounded-full bg-ink-200">
          <div
            className="h-full rounded-full bg-brand-400 transition-all"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <p className="mt-5 text-sm text-ink-600">
          {wrong.length === 0
            ? "Respondiste todo bien. Excelente trabajo."
            : wrong.length === 1
              ? "Revisa abajo la pregunta que fallaste."
              : `Revisa abajo las ${wrong.length} preguntas que fallaste.`}
        </p>
      </section>

      {/* Detalle pregunta por pregunta */}
      <h2 className="mb-4 mt-10 text-lg font-bold">Revision de tus respuestas</h2>

      <ol className="space-y-4">
        {questions.map((q) => {
          const selectedIds = new Set(q.selected_option_ids);
          const answered = q.selected_option_ids.length > 0;
          const correctLabels = q.options
            .filter((o) => o.is_correct)
            .map((o) => o.label);

          return (
            <li
              key={q.question_id}
              className={`card border-l-4 p-6 ${
                q.is_correct ? "border-l-success-500" : "border-l-danger-500"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <p className="font-semibold leading-snug">
                  <span className="mr-2 text-ink-400">{q.position}.</span>
                  {q.prompt}
                  {q.is_multiple && (
                    <span className="ml-2 align-middle text-xs font-bold text-ink-400">
                      (varias respuestas)
                    </span>
                  )}
                </p>
                <span
                  className={`badge shrink-0 ${
                    q.is_correct
                      ? "bg-success-100 text-success-800"
                      : "bg-danger-100 text-danger-800"
                  }`}
                >
                  {q.is_correct ? "Correcta" : "Incorrecta"}
                </span>
              </div>

              <ul className="mt-4 space-y-2">
                {q.options.map((option, i) => {
                  const isSelected = selectedIds.has(option.id);
                  const isCorrect = option.is_correct;

                  let style = "border-ink-200 bg-white text-ink-600";
                  if (isCorrect) style = "border-success-200 bg-success-50 text-success-800";
                  else if (isSelected) style = "border-danger-200 bg-danger-50 text-danger-800";

                  return (
                    <li
                      key={option.id}
                      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${style}`}
                    >
                      <span className="mt-px font-bold">{String.fromCharCode(65 + i)}</span>
                      <span className="flex-1">{option.label}</span>
                      {isCorrect && (
                        <span className="shrink-0 text-xs font-bold text-success-700">
                          Correcta
                        </span>
                      )}
                      {isSelected && !isCorrect && (
                        <span className="shrink-0 text-xs font-bold text-danger-700">
                          Tu respuesta
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>

              {!answered && (
                <p className="mt-3 text-sm text-ink-500">No respondiste esta pregunta.</p>
              )}

              {/* Si hay explicacion la mostramos; si no, las respuestas correctas
                  de arriba ya quedan marcadas y con eso alcanza. */}
              {q.explanation ? (
                <div className="mt-4 rounded-xl border-l-4 border-brand-400 bg-ink-50 p-4">
                  <p className="eyebrow">Por que</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-700">{q.explanation}</p>
                </div>
              ) : (
                !q.is_correct &&
                correctLabels.length > 0 && (
                  <p className="mt-4 text-sm text-ink-600">
                    {correctLabels.length === 1 ? "La respuesta correcta era: " : "Las respuestas correctas eran: "}
                    <strong>{correctLabels.join(", ")}</strong>
                  </p>
                )
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Link href={`/q/${quiz.slug}`} className="btn-secondary sm:flex-1">
          Volver a intentarlo
        </Link>
        <Link href="/cuestionarios" className="btn-secondary sm:flex-1">
          Otros cuestionarios
        </Link>
      </div>
    </main>
  );
}
