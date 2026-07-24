import Link from "next/link";
import QuizForm from "@/components/QuizForm";
import { blankForm } from "@/lib/quiz-form";
import { DEFAULT_COHORT } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default function NuevoCuestionarioPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Crear cuestionario</h1>
        <p className="mt-1.5 text-sm text-ink-600">
          Si ya tienes las preguntas en un archivo, es mas rapido{" "}
          <Link href="/admin/importar" className="font-bold text-ink-900 underline">
            importarlas
          </Link>
          .
        </p>
      </header>

      <QuizForm initial={blankForm(DEFAULT_COHORT)} />
    </div>
  );
}
