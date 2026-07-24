import Link from "next/link";
import { notFound } from "next/navigation";
import { getQuizFull } from "@/lib/queries";
import QuizForm, { type QuizFormInitial } from "@/components/QuizForm";

export const dynamic = "force-dynamic";

export default async function EditarCuestionarioPage({ params }: { params: { id: string } }) {
  const quiz = await getQuizFull(params.id);
  if (!quiz) notFound();

  const initial: QuizFormInitial = {
    id: quiz.id,
    title: quiz.title,
    certification: quiz.certification,
    session: quiz.session,
    cohort: quiz.cohort,
    description: quiz.description ?? "",
    time_limit_minutes: quiz.time_limit_minutes ? String(quiz.time_limit_minutes) : "",
    is_published: quiz.is_published,
    questions: quiz.questions.map((q) => ({
      prompt: q.prompt,
      explanation: q.explanation ?? "",
      is_multiple: q.is_multiple,
      options: q.options.map((o) => ({ label: o.label, is_correct: o.is_correct })),
    })),
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href={`/admin/cuestionarios/${quiz.id}`}
        className="text-sm text-ink-500 hover:text-ink-700 hover:underline"
      >
        ← {quiz.title}
      </Link>

      <header className="mb-6 mt-3">
        <h1 className="text-2xl font-bold tracking-tight">Editar cuestionario</h1>
        <p className="mt-1.5 rounded-xl border-l-4 border-brand-400 bg-ink-50 p-3 text-sm text-ink-700">
          Ojo: al guardar se reescriben las preguntas, y eso borra las respuestas ya entregadas de
          este cuestionario. Si ya lo respondieron y solo quieres cambiar algo, mejor duplica las
          preguntas en uno nuevo.
        </p>
      </header>

      <QuizForm initial={initial} />
    </div>
  );
}
