import Link from "next/link";
import { listPublishedQuizzes } from "@/lib/queries";
import { errorMessage } from "@/lib/errors";
import SiteHeader from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Cuestionarios | Laboratoria",
};

export default async function HomePage() {
  let quizzes: Awaited<ReturnType<typeof listPublishedQuizzes>> = [];
  let loadError: string | null = null;

  try {
    quizzes = await listPublishedQuizzes();
  } catch (e) {
    loadError = errorMessage(e, "No pudimos conectar con la base de datos.");
  }

  // agrupamos por certificacion para que la lista se lea facil en clase
  const byCertification = quizzes.reduce<Record<string, typeof quizzes>>((acc, quiz) => {
    (acc[quiz.certification] ||= []).push(quiz);
    return acc;
  }, {});

  const hayQuizzes = !loadError && quizzes.length > 0;

  return (
    <>
      <SiteHeader />

      {hayQuizzes && (
        <div className="bg-brand-400 px-5 py-2.5 text-center">
          <p className="text-sm font-bold text-ink-900">
            Responde pregunta por pregunta y al terminar revisa que fallaste y por que.
          </p>
        </div>
      )}

      <main className="mx-auto max-w-3xl px-5 py-12">
        <header className="mb-10">
          <p className="eyebrow">Cuestionarios de practica</p>
          <h1 className="mt-2 text-4xl font-bold tracking-tight">
            Hola! Elige tu <span className="highlight">cuestionario</span>
          </h1>
          <p className="mt-3 text-ink-600">
            Toca el cuestionario de tu sesion. Te pediremos tu nombre y correo, y podras responderlo
            las veces que quieras.
          </p>
        </header>

        {loadError && (
          <div className="card border-danger-200 bg-danger-50 p-5">
            <p className="font-bold text-danger-800">No pudimos cargar los cuestionarios</p>
            <p className="mt-1 text-sm text-danger-700">{loadError}</p>
          </div>
        )}

        {/* Sin contenido: el mensaje de espera para las alumnas */}
        {!loadError && quizzes.length === 0 && (
          <div className="card p-10 text-center">
            <span aria-hidden className="text-4xl">
              🌱
            </span>
            <p className="mt-4 text-lg font-bold">Todavia no hay cuestionarios disponibles</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-600">
              Espera a que tu facilitadora publique el contenido de la sesion. Vuelve a entrar en un
              ratito.
            </p>
          </div>
        )}

        <div className="space-y-9">
          {Object.entries(byCertification).map(([certification, group]) => (
            <section key={certification}>
              <h2 className="eyebrow mb-3">{certification}</h2>
              <ul className="space-y-3">
                {group.map((quiz) => (
                  <li key={quiz.id}>
                    <Link
                      href={`/q/${quiz.slug}`}
                      className="card flex items-center justify-between gap-4 p-5 transition hover:border-ink-900 hover:shadow-md"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-lg font-bold">{quiz.title}</p>
                        <p className="mt-1 text-sm text-ink-500">
                          {quiz.session} · {quiz.question_count}{" "}
                          {quiz.question_count === 1 ? "pregunta" : "preguntas"}
                          {quiz.time_limit_minutes ? ` · ${quiz.time_limit_minutes} min` : ""}
                        </p>
                      </div>
                      <span className="btn-primary shrink-0">Empezar</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
