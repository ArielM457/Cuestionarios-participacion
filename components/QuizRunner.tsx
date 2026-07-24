"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { QuizPublic } from "@/lib/types";
import { formatSeconds, isValidEmail } from "@/lib/utils";
import { errorMessage } from "@/lib/errors";

type Phase = "intro" | "playing" | "review" | "sending";

/** Guardamos el avance en el navegador: si se recarga la pagina o se cae el
 *  wifi a mitad del cuestionario, no se pierde nada. */
type SavedProgress = {
  attemptId: string;
  deadline: number | null; // timestamp ms
  answers: Record<string, string[]>;
  index: number;
};

function storageKey(slug: string) {
  return `lab-quiz:${slug}`;
}

export default function QuizRunner({ quiz }: { quiz: QuizPublic }) {
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("intro");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [index, setIndex] = useState(0);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const submittingRef = useRef(false);

  const questions = quiz.questions;
  const current = questions[index];
  const answeredCount = useMemo(
    () => questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length,
    [questions, answers]
  );
  const unanswered = questions.length - answeredCount;

  // --- recuperar avance guardado ----------------------------------------
  useEffect(() => {
    const raw = window.localStorage.getItem(storageKey(quiz.slug));
    if (!raw) return;
    try {
      const saved: SavedProgress = JSON.parse(raw);
      if (!saved.attemptId) return;
      setAttemptId(saved.attemptId);
      setAnswers(saved.answers ?? {});
      setIndex(Math.min(saved.index ?? 0, questions.length - 1));
      setDeadline(saved.deadline ?? null);
      setPhase("playing");
    } catch {
      window.localStorage.removeItem(storageKey(quiz.slug));
    }
  }, [quiz.slug, questions.length]);

  // --- persistir avance --------------------------------------------------
  useEffect(() => {
    if (!attemptId || phase === "intro") return;
    const payload: SavedProgress = { attemptId, deadline, answers, index };
    window.localStorage.setItem(storageKey(quiz.slug), JSON.stringify(payload));
  }, [attemptId, deadline, answers, index, phase, quiz.slug]);

  const submit = useCallback(
    async (id: string, finalAnswers: Record<string, string[]>) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      setPhase("sending");
      setError(null);

      const responses = questions.map((q) => ({
        question_id: q.id,
        option_ids: finalAnswers[q.id] ?? [],
      }));

      try {
        const res = await fetch(`/api/attempts/${id}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ responses }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "No pudimos guardar tus respuestas.");

        window.localStorage.removeItem(storageKey(quiz.slug));
        router.push(`/q/${quiz.slug}/resultado/${id}`);
      } catch (e) {
        submittingRef.current = false;
        setPhase("review");
        setError(errorMessage(e, "No pudimos guardar tus respuestas. Intenta de nuevo."));
      }
    },
    [questions, quiz.slug, router]
  );

  // --- temporizador ------------------------------------------------------
  useEffect(() => {
    if (!deadline || phase === "intro" || phase === "sending") return;

    const tick = () => {
      const left = Math.round((deadline - Date.now()) / 1000);
      setSecondsLeft(left);
      if (left <= 0 && attemptId) submit(attemptId, answers);
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline, phase, attemptId, answers, submit]);

  async function handleStart(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (name.trim().length < 2) return setError("Escribe tu nombre completo.");
    if (!isValidEmail(email)) return setError("Ese email no parece valido.");

    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: quiz.slug, name, email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No pudimos iniciar el cuestionario.");

      setAttemptId(data.attemptId);
      setDeadline(
        quiz.time_limit_minutes ? Date.now() + quiz.time_limit_minutes * 60_000 : null
      );
      setPhase("playing");
    } catch (e) {
      setError(errorMessage(e, "No pudimos iniciar el cuestionario."));
    }
  }

  function choose(optionId: string) {
    setAnswers((prev) => {
      const currentSelection = prev[current.id] ?? [];

      if (current.is_multiple) {
        // toggle: agrega o quita esta opcion
        const next = currentSelection.includes(optionId)
          ? currentSelection.filter((id) => id !== optionId)
          : [...currentSelection, optionId];
        return { ...prev, [current.id]: next };
      }

      // respuesta unica: reemplaza (y permite deseleccionar tocando de nuevo)
      const next = currentSelection[0] === optionId ? [] : [optionId];
      return { ...prev, [current.id]: next };
    });
  }

  function goNext() {
    if (index < questions.length - 1) setIndex(index + 1);
    else setPhase("review");
  }

  // =====================================================================
  // Pantalla 1: quien eres
  // =====================================================================
  if (phase === "intro") {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg items-center px-5 py-10">
        <div className="w-full">
          <Link
            href="/"
            className="text-sm font-semibold text-ink-500 hover:text-ink-900 hover:underline"
          >
            ← Todos los cuestionarios
          </Link>

          <div className="card mt-4 p-7">
            <p className="eyebrow">{quiz.certification}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">{quiz.title}</h1>
            <p className="mt-1 text-sm text-ink-500">{quiz.session}</p>

            {quiz.description && <p className="mt-4 text-ink-600">{quiz.description}</p>}

            <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 rounded-xl bg-ink-50 p-4 text-sm">
              <div>
                <dt className="text-ink-500">Preguntas</dt>
                <dd className="font-semibold">{questions.length}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Tiempo</dt>
                <dd className="font-semibold">
                  {quiz.time_limit_minutes ? `${quiz.time_limit_minutes} minutos` : "Sin limite"}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleStart} className="mt-6 space-y-4">
              <div>
                <label htmlFor="name" className="label">
                  Tu nombre
                </label>
                <input
                  id="name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ana Perez"
                  autoComplete="name"
                />
              </div>
              <div>
                <label htmlFor="email" className="label">
                  Tu email
                </label>
                <input
                  id="email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ana@ejemplo.com"
                  autoComplete="email"
                />
                <p className="mt-1.5 text-xs text-ink-400">
                  Lo usamos solo para que tu facilitadora identifique tus respuestas.
                </p>
              </div>

              {error && <p className="text-sm font-semibold text-danger-700">{error}</p>}

              <button type="submit" className="btn-primary w-full">
                Empezar cuestionario
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  // =====================================================================
  // Pantalla 3: revisar antes de entregar
  // =====================================================================
  if (phase === "review" || phase === "sending") {
    return (
      <main className="mx-auto max-w-2xl px-5 py-10">
        <div className="card p-7">
          <h1 className="text-2xl font-bold tracking-tight">Antes de entregar</h1>
          <p className="mt-2 text-ink-600">
            Respondiste <strong>{answeredCount}</strong> de <strong>{questions.length}</strong>{" "}
            preguntas.
            {unanswered > 0 && (
              <>
                {" "}
                Quedan <strong>{unanswered}</strong> sin responder y contarian como incorrectas.
              </>
            )}
          </p>

          <ul className="mt-5 grid grid-cols-5 gap-2 sm:grid-cols-8">
            {questions.map((q, i) => {
              const done = (answers[q.id]?.length ?? 0) > 0;
              return (
                <li key={q.id}>
                  <button
                    onClick={() => {
                      setIndex(i);
                      setPhase("playing");
                    }}
                    disabled={phase === "sending"}
                    className={`h-11 w-full rounded-lg border text-sm font-semibold transition ${
                      done
                        ? "border-ink-300 bg-white text-ink-800 hover:border-ink-900"
                        : "border-ink-900 bg-brand-400 text-ink-900 hover:bg-brand-300"
                    }`}
                    title={done ? "Respondida" : "Sin responder"}
                  >
                    {i + 1}
                  </button>
                </li>
              );
            })}
          </ul>

          {error && <p className="mt-5 text-sm font-semibold text-danger-700">{error}</p>}

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button
              className="btn-secondary sm:flex-1"
              onClick={() => setPhase("playing")}
              disabled={phase === "sending"}
            >
              Seguir revisando
            </button>
            <button
              className="btn-primary sm:flex-1"
              onClick={() => attemptId && submit(attemptId, answers)}
              disabled={phase === "sending"}
            >
              {phase === "sending" ? "Enviando…" : "Entregar y ver resultados"}
            </button>
          </div>
        </div>
      </main>
    );
  }

  // =====================================================================
  // Pantalla 2: una pregunta a la vez
  // =====================================================================
  const progress = ((index + 1) / questions.length) * 100;
  const lowTime = secondsLeft !== null && secondsLeft <= 60;

  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <p className="text-sm font-medium text-ink-500">
          Pregunta {index + 1} de {questions.length}
        </p>
        {secondsLeft !== null && (
          <p
            className={`badge tabular-nums ${
              lowTime ? "bg-danger-100 text-danger-700" : "bg-brand-400 text-ink-900"
            }`}
          >
            {formatSeconds(secondsLeft)} restantes
          </p>
        )}
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-200">
        <div
          className="h-full rounded-full bg-brand-400 transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="card mt-5 p-7">
        <h1 className="text-xl font-semibold leading-snug">{current.prompt}</h1>

        {current.is_multiple && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-ink-800">
            Selecciona todas las que correspondan
          </p>
        )}

        <div className="mt-6 space-y-3">
          {current.options.map((option, i) => {
            const selected = (answers[current.id] ?? []).includes(option.id);
            // el indicador es cuadrado en preguntas de varias respuestas,
            // circular cuando es de una sola: la forma le dice a la alumna
            // cuantas puede marcar antes de tocar nada
            const shape = current.is_multiple ? "rounded-md" : "rounded-full";
            return (
              <button
                key={option.id}
                onClick={() => choose(option.id)}
                className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                  selected
                    ? "border-ink-900 bg-brand-100 ring-4 ring-brand-200"
                    : "border-ink-200 bg-white hover:border-ink-400 hover:bg-ink-50"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border text-xs font-bold ${shape} ${
                    selected
                      ? "border-ink-900 bg-ink-900 text-white"
                      : "border-ink-300 text-ink-500"
                  }`}
                >
                  {selected && current.is_multiple ? "✓" : String.fromCharCode(65 + i)}
                </span>
                <span className="text-ink-800">{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          className="btn-secondary"
          onClick={() => setIndex(Math.max(0, index - 1))}
          disabled={index === 0}
        >
          Anterior
        </button>

        <button className="btn-ghost" onClick={() => setPhase("review")}>
          Ver todas
        </button>

        <button className="btn-primary" onClick={goNext}>
          {index === questions.length - 1 ? "Revisar y entregar" : "Siguiente"}
        </button>
      </div>
    </main>
  );
}
