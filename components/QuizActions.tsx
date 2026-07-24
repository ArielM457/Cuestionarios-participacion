"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorMessage } from "@/lib/errors";

/** "Cohorte 2" -> "Cohorte 3". Si no encuentra numero, deja el texto igual. */
function suggestNextCohort(current: string): string {
  const match = current.match(/(\d+)\s*$/);
  if (!match) return current;
  const next = Number(match[1]) + 1;
  return current.replace(/\d+\s*$/, String(next));
}

export default function QuizActions({
  quizId,
  slug,
  isPublished,
  currentCohort,
}: {
  quizId: string;
  slug: string;
  isPublished: boolean;
  currentCohort: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [cohort, setCohort] = useState(() => suggestNextCohort(currentCohort));
  const [error, setError] = useState<string | null>(null);

  async function togglePublished() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/quizzes/${quizId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_published: !isPublished }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "No pudimos cambiar el estado del cuestionario.");
      }
      router.refresh();
    } catch (e) {
      setError(errorMessage(e, "No pudimos cambiar el estado del cuestionario."));
    } finally {
      setBusy(false);
    }
  }

  async function reopen() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/quizzes/${quizId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cohort }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No pudimos reabrir el cuestionario.");
      setReopening(false);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e, "No pudimos reabrir el cuestionario."));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    const ok = window.confirm(
      "Vas a eliminar este cuestionario y TODAS las respuestas de las alumnas, de todas las cohortes. Esta accion no se puede deshacer. Continuar?"
    );
    if (!ok) return;

    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/quizzes/${quizId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("No pudimos eliminar el cuestionario.");
      router.push("/admin/cuestionarios");
      router.refresh();
    } catch (e) {
      setError(errorMessage(e, "No pudimos eliminar el cuestionario."));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Link href={`/admin/cuestionarios/${quizId}/compartir`} className="btn-primary">
          Compartir
        </Link>
        <Link href={`/q/${slug}`} target="_blank" className="btn-secondary">
          Previsualizar ↗
        </Link>
        <Link href={`/admin/cuestionarios/${quizId}/editar`} className="btn-secondary">
          Editar
        </Link>
        <button
          onClick={() => {
            setError(null);
            setReopening((v) => !v);
          }}
          className="btn-secondary"
          disabled={busy}
        >
          Reabrir para otra cohorte
        </button>
        <button onClick={togglePublished} className="btn-secondary" disabled={busy}>
          {isPublished ? "Despublicar" : "Publicar"}
        </button>
        <button onClick={remove} className="btn-danger" disabled={busy}>
          Eliminar
        </button>
      </div>

      {error && !reopening && (
        <p className="text-sm font-semibold text-danger-700">{error}</p>
      )}

      {reopening && (
        <div className="card w-full max-w-md p-4 text-left sm:w-96">
          <p className="text-sm font-bold">Reabrir para otra cohorte</p>
          <p className="mt-1 text-xs text-ink-500">
            El cuestionario se publica de nuevo con esta cohorte. Las respuestas de{" "}
            <strong>{currentCohort}</strong> se conservan y las podras seguir viendo aparte.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              className="input"
              value={cohort}
              onChange={(e) => setCohort(e.target.value)}
              placeholder="Cohorte 3"
              autoFocus
            />
            <button onClick={reopen} className="btn-primary shrink-0" disabled={busy || !cohort.trim()}>
              {busy ? "…" : "Reabrir"}
            </button>
          </div>
          {error && <p className="mt-2 text-sm font-semibold text-danger-700">{error}</p>}
        </div>
      )}
    </div>
  );
}
