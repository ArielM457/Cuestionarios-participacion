"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Attempt, QuestionStat } from "@/lib/types";
import { formatDate } from "@/lib/utils";

type QuizQuestion = {
  id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  is_multiple: boolean;
  options: { id: string; position: number; label: string; is_correct: boolean }[];
};

type Tab = "preguntas" | "personas";

export default function QuizResults({
  quizId,
  cohort,
  attempts,
  stats,
  questions,
}: {
  quizId: string;
  cohort: string;
  attempts: Attempt[];
  stats: QuestionStat[];
  questions: QuizQuestion[];
}) {
  const [tab, setTab] = useState<Tab>("preguntas");
  const [search, setSearch] = useState("");

  const statByQuestion = useMemo(
    () => new Map(stats.map((s) => [s.question_id, s])),
    [stats]
  );

  const filteredAttempts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return attempts;
    return attempts.filter(
      (a) =>
        a.student_name.toLowerCase().includes(needle) ||
        a.student_email.toLowerCase().includes(needle)
    );
  }, [attempts, search]);

  return (
    <div>
      {/* Pestanas */}
      <div className="mb-5 flex gap-1 border-b border-ink-200">
        {(
          [
            ["preguntas", `Por pregunta (${questions.length})`],
            ["personas", `Por persona (${attempts.length})`],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === value
                ? "border-ink-900 text-ink-900"
                : "border-transparent text-ink-500 hover:text-ink-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ---------------- Por pregunta ---------------- */}
      {tab === "preguntas" && (
        <div className="space-y-3">
          {attempts.length === 0 && (
            <p className="card p-6 text-sm text-ink-600">
              Todavia nadie respondio este cuestionario. Cuando entreguen, aqui vas a ver el
              porcentaje de acierto de cada pregunta.
            </p>
          )}

          {questions.map((question) => {
            const stat = statByQuestion.get(question.id);
            const pct = stat?.porcentaje_acierto ?? null;
            const correctLabels = question.options
              .filter((o) => o.is_correct)
              .map((o) => o.label);

            // Colores segun que tan mal fue: rojo = tema para repasar en vivo
            const barColor =
              pct === null
                ? "bg-ink-300"
                : pct >= 80
                  ? "bg-success-500"
                  : pct >= 50
                    ? "bg-brand-400"
                    : "bg-danger-500";

            return (
              <div key={question.id} className="card p-5">
                <div className="flex items-start justify-between gap-4">
                  <p className="font-medium leading-snug">
                    <span className="mr-2 text-ink-400">{question.position}.</span>
                    {question.prompt}
                    {question.is_multiple && (
                      <span className="ml-2 align-middle text-xs font-bold text-ink-400">
                        (varias)
                      </span>
                    )}
                  </p>
                  <p className="shrink-0 text-right">
                    <span className="text-2xl font-bold tabular-nums">
                      {pct === null ? "—" : `${pct}%`}
                    </span>
                    <span className="block text-xs text-ink-500">
                      {stat?.correctas ?? 0}/{stat?.total_respuestas ?? 0} acertaron
                    </span>
                  </p>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-ink-100">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${pct ?? 0}%` }}
                  />
                </div>

                {correctLabels.length > 0 && (
                  <p className="mt-3 text-sm text-ink-600">
                    {correctLabels.length > 1 ? "Respuestas correctas: " : "Respuesta correcta: "}
                    <strong>{correctLabels.join(", ")}</strong>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ---------------- Por persona ---------------- */}
      {tab === "personas" && (
        <div>
          <input
            className="input mb-4 max-w-sm"
            placeholder="Buscar por nombre o email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {attempts.length === 0 ? (
            <p className="card p-6 text-sm text-ink-600">
              Todavia nadie entrego este cuestionario.
            </p>
          ) : filteredAttempts.length === 0 ? (
            <p className="card p-6 text-sm text-ink-600">
              Nadie coincide con «{search}».
            </p>
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-ink-200 bg-ink-50 text-left text-xs uppercase tracking-wide text-ink-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Nombre</th>
                      <th className="px-5 py-3 font-semibold">Email</th>
                      <th className="px-5 py-3 text-right font-semibold">Puntaje</th>
                      <th className="px-5 py-3 text-right font-semibold">%</th>
                      <th className="px-5 py-3 font-semibold">Entregado</th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {filteredAttempts.map((attempt) => {
                      const total = attempt.total || 1;
                      const pct = Math.round(((attempt.score ?? 0) / total) * 100);
                      return (
                        <tr key={attempt.id} className="transition hover:bg-ink-50">
                          <td className="px-5 py-3.5 font-medium">{attempt.student_name}</td>
                          <td className="px-5 py-3.5 text-ink-600">{attempt.student_email}</td>
                          <td className="px-5 py-3.5 text-right tabular-nums">
                            {attempt.score}/{attempt.total}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <span
                              className={`badge tabular-nums ${
                                pct >= 80
                                  ? "bg-success-100 text-success-800"
                                  : pct >= 50
                                    ? "bg-brand-400 text-ink-900"
                                    : "bg-danger-100 text-danger-800"
                              }`}
                            >
                              {pct}%
                            </span>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap text-ink-500">
                            {formatDate(attempt.submitted_at)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Link
                              href={`/admin/cuestionarios/${quizId}/intentos/${attempt.id}?cohort=${encodeURIComponent(cohort)}`}
                              className="font-bold text-ink-900 underline decoration-brand-400 decoration-2 underline-offset-4 hover:decoration-ink-900"
                            >
                              Ver respuestas
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
