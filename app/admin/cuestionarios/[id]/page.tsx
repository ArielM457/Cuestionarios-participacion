import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getQuestionStats,
  getQuizFull,
  listAttempts,
  listCohorts,
} from "@/lib/queries";
import QuizActions from "@/components/QuizActions";
import QuizResults from "@/components/QuizResults";

export const dynamic = "force-dynamic";

export default async function QuizDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { cohort?: string };
}) {
  const quiz = await getQuizFull(params.id);
  if (!quiz) notFound();

  const cohorts = await listCohorts(quiz.id);

  // por defecto mostramos la cohorte abierta ahora; si esa aun no respondio
  // nadie pero hay resultados de otra, mostramos la mas reciente con datos
  const requested = searchParams.cohort;
  const activeCohort =
    requested && (requested === quiz.cohort || cohorts.includes(requested))
      ? requested
      : cohorts.includes(quiz.cohort)
        ? quiz.cohort
        : cohorts[0] ?? quiz.cohort;

  const [attempts, stats] = await Promise.all([
    listAttempts(quiz.id, activeCohort),
    getQuestionStats(quiz.id, activeCohort),
  ]);

  const average =
    attempts.length > 0
      ? Math.round(
          (attempts.reduce((sum, a) => sum + (a.score ?? 0) / (a.total || 1), 0) /
            attempts.length) *
            100
        )
      : null;

  // pestañas de cohorte: la abierta siempre aparece, aunque todavia no tenga intentos
  const cohortTabs = Array.from(new Set([quiz.cohort, ...cohorts]));

  return (
    <div>
      <Link
        href="/admin/cuestionarios"
        className="text-sm text-ink-500 hover:text-ink-900 hover:underline"
      >
        ← Cuestionarios
      </Link>

      <header className="mb-7 mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">{quiz.certification}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{quiz.title}</h1>
          <p className="mt-1 text-sm text-ink-500">
            {quiz.session} · {quiz.questions.length}{" "}
            {quiz.questions.length === 1 ? "pregunta" : "preguntas"}
            {quiz.time_limit_minutes ? ` · ${quiz.time_limit_minutes} min` : " · sin limite"}
          </p>
        </div>

        <QuizActions
          quizId={quiz.id}
          slug={quiz.slug}
          isPublished={quiz.is_published}
          currentCohort={quiz.cohort}
        />
      </header>

      {/* Cohorte abierta ahora mismo */}
      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3">
        <span className="text-sm text-ink-600">Cohorte abierta ahora:</span>
        <span className="badge bg-brand-400 text-ink-900">{quiz.cohort}</span>
        <span className="ml-auto text-xs text-ink-400">
          Las alumnas que respondan ahora quedan en esta cohorte.
        </span>
      </div>

      {/* Metricas de arriba */}
      <div className="mb-7 grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-sm text-ink-500">Respondieron ({activeCohort})</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{attempts.length}</p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-ink-500">Promedio del grupo</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">
            {average === null ? "—" : `${average}%`}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-sm text-ink-500">Estado</p>
          <p className="mt-1.5">
            <span
              className={`badge ${
                quiz.is_published ? "bg-success-100 text-success-800" : "bg-ink-100 text-ink-600"
              }`}
            >
              {quiz.is_published ? "Publicado" : "Borrador"}
            </span>
          </p>
        </div>
      </div>

      {/* Filtro por cohorte: solo aparece si hay mas de una */}
      {cohortTabs.length > 1 && (
        <div className="mb-5">
          <p className="eyebrow mb-2">Resultados por cohorte</p>
          <div className="flex flex-wrap gap-2">
            {cohortTabs.map((c) => {
              const active = c === activeCohort;
              return (
                <Link
                  key={c}
                  href={`/admin/cuestionarios/${quiz.id}?cohort=${encodeURIComponent(c)}`}
                  className={`rounded-full border-2 px-3.5 py-1.5 text-sm font-bold transition ${
                    active
                      ? "border-ink-900 bg-ink-900 text-white"
                      : "border-ink-200 bg-white text-ink-700 hover:border-ink-900"
                  }`}
                >
                  {c}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Resultados</h2>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={`/api/admin/quizzes/${quiz.id}/export?cohort=${encodeURIComponent(activeCohort)}`}
            className="btn-secondary"
          >
            Exportar CSV ({activeCohort})
          </a>
          {cohortTabs.length > 1 && (
            <a
              href={`/api/admin/quizzes/${quiz.id}/export`}
              className="text-sm font-semibold text-ink-500 underline hover:text-ink-900"
            >
              o exportar todas las cohortes
            </a>
          )}
        </div>
      </div>

      <QuizResults
        quizId={quiz.id}
        cohort={activeCohort}
        attempts={attempts}
        stats={stats}
        questions={quiz.questions}
      />
    </div>
  );
}
