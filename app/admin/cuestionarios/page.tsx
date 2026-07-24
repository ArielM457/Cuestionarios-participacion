import Link from "next/link";
import { listQuizzes } from "@/lib/queries";
import { formatDate } from "@/lib/utils";
import { errorMessage } from "@/lib/errors";

export const dynamic = "force-dynamic";

export default async function CuestionariosPage() {
  let quizzes: Awaited<ReturnType<typeof listQuizzes>> = [];
  let loadError: string | null = null;

  try {
    quizzes = await listQuizzes();
  } catch (e) {
    loadError = errorMessage(e, "No pudimos conectar con la base de datos.");
  }

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cuestionarios</h1>
          <p className="mt-1.5 text-sm text-ink-600">
            Entra a cualquiera para ver las respuestas de las alumnas.
          </p>
        </div>
        <Link href="/admin/nuevo" className="btn-primary">
          + Crear cuestionario
        </Link>
      </header>

      {loadError && (
        <div className="card border-danger-200 bg-danger-50 p-5">
          <p className="font-bold text-danger-800">No pudimos cargar los cuestionarios</p>
          <p className="mt-1 text-sm text-danger-700">{loadError}</p>
          <p className="mt-3 text-sm text-danger-700">
            Revisa que <code className="font-mono">.env.local</code> tenga las claves de Supabase y
            que hayas corrido <code className="font-mono">supabase/schema.sql</code>.
          </p>
        </div>
      )}

      {!loadError && quizzes.length === 0 && (
        <div className="card p-10 text-center">
          <p className="text-lg font-semibold">Todavia no hay cuestionarios</p>
          <p className="mt-2 text-sm text-ink-600">
            Crea el primero a mano o importa un archivo con las preguntas ya escritas.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href="/admin/nuevo" className="btn-primary">
              Crear cuestionario
            </Link>
            <Link href="/admin/importar" className="btn-secondary">
              Importar archivo
            </Link>
          </div>
        </div>
      )}

      {quizzes.length > 0 && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-ink-200 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Cuestionario</th>
                  <th className="px-5 py-3 font-semibold">Certificacion</th>
                  <th className="px-5 py-3 font-semibold">Sesion</th>
                  <th className="px-5 py-3 font-semibold">Cohorte</th>
                  <th className="px-5 py-3 text-right font-semibold">Preguntas</th>
                  <th className="px-5 py-3 text-right font-semibold">Respuestas</th>
                  <th className="px-5 py-3 font-semibold">Estado</th>
                  <th className="px-5 py-3 font-semibold">Creado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {quizzes.map((quiz) => (
                  <tr key={quiz.id} className="transition hover:bg-ink-50">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/admin/cuestionarios/${quiz.id}`}
                        className="font-bold text-ink-900 underline decoration-brand-400 decoration-2 underline-offset-4 hover:decoration-ink-900"
                      >
                        {quiz.title}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-ink-600">{quiz.certification}</td>
                    <td className="px-5 py-3.5 text-ink-600">{quiz.session}</td>
                    <td className="px-5 py-3.5">
                      <span className="badge bg-brand-100 text-ink-800">{quiz.cohort}</span>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-ink-600">
                      {quiz.question_count}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-ink-600">
                      {quiz.attempt_count}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`badge ${
                          quiz.is_published
                            ? "bg-success-100 text-success-800"
                            : "bg-ink-100 text-ink-600"
                        }`}
                      >
                        {quiz.is_published ? "Publicado" : "Borrador"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-ink-500">
                      {formatDate(quiz.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
