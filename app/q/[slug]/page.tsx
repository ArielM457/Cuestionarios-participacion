import Link from "next/link";
import { notFound } from "next/navigation";
import { getQuizPublicBySlug } from "@/lib/queries";
import { getSupabase } from "@/lib/supabase";
import QuizRunner from "@/components/QuizRunner";

export const dynamic = "force-dynamic";

export default async function QuizPage({ params }: { params: { slug: string } }) {
  const quiz = await getQuizPublicBySlug(params.slug);
  if (!quiz) notFound();

  // el estado de publicacion no viaja en QuizPublic, lo consultamos aparte
  const db = getSupabase();
  const { data: meta } = await db
    .from("quizzes")
    .select("is_published")
    .eq("id", quiz.id)
    .maybeSingle();

  if (!meta?.is_published) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-5">
        <div className="card w-full p-8 text-center">
          <h1 className="text-xl font-bold">Este cuestionario esta cerrado</h1>
          <p className="mt-2 text-sm text-ink-600">
            Pide a tu facilitadora que lo publique para poder responderlo.
          </p>
          <Link href="/cuestionarios" className="btn-secondary mt-6">
            Ver otros cuestionarios
          </Link>
        </div>
      </main>
    );
  }

  if (quiz.questions.length === 0) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center px-5">
        <div className="card w-full p-8 text-center">
          <h1 className="text-xl font-bold">Este cuestionario todavia no tiene preguntas</h1>
          <Link href="/cuestionarios" className="btn-secondary mt-6">
            Ver otros cuestionarios
          </Link>
        </div>
      </main>
    );
  }

  return <QuizRunner quiz={quiz} />;
}
