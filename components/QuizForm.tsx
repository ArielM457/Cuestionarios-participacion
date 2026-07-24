"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { QuizDraft } from "@/lib/types";
import { errorMessage } from "@/lib/errors";

type DraftOption = { label: string; is_correct: boolean };
type DraftQuestion = {
  prompt: string;
  explanation: string;
  is_multiple: boolean;
  options: DraftOption[];
};

function emptyQuestion(): DraftQuestion {
  return {
    prompt: "",
    explanation: "",
    is_multiple: false,
    options: [
      { label: "", is_correct: true },
      { label: "", is_correct: false },
      { label: "", is_correct: false },
      { label: "", is_correct: false },
    ],
  };
}

export type QuizFormInitial = {
  id?: string;
  title: string;
  certification: string;
  session: string;
  cohort: string;
  description: string;
  time_limit_minutes: string;
  is_published: boolean;
  questions: DraftQuestion[];
};

export function blankForm(defaultCohort: string): QuizFormInitial {
  return {
    title: "",
    certification: "",
    session: "",
    cohort: defaultCohort,
    description: "",
    time_limit_minutes: "",
    is_published: true,
    questions: [emptyQuestion()],
  };
}

export default function QuizForm({ initial }: { initial: QuizFormInitial }) {
  const router = useRouter();
  const isEdit = !!initial.id;

  const [form, setForm] = useState<QuizFormInitial>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function patch(changes: Partial<QuizFormInitial>) {
    setForm((prev) => ({ ...prev, ...changes }));
  }

  function updateQuestion(index: number, changes: Partial<DraftQuestion>) {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => (i === index ? { ...q, ...changes } : q)),
    }));
  }

  function updateOption(qIndex: number, oIndex: number, changes: Partial<DraftOption>) {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) =>
        i !== qIndex
          ? q
          : { ...q, options: q.options.map((o, j) => (j === oIndex ? { ...o, ...changes } : o)) }
      ),
    }));
  }

  /**
   * Marca la correcta. En preguntas de una sola respuesta reemplaza (como un
   * radio); en las de varias respuestas hace toggle (como un checkbox).
   */
  function markCorrect(qIndex: number, oIndex: number) {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => {
        if (i !== qIndex) return q;
        const options = q.is_multiple
          ? q.options.map((o, j) => (j === oIndex ? { ...o, is_correct: !o.is_correct } : o))
          : q.options.map((o, j) => ({ ...o, is_correct: j === oIndex }));
        return { ...q, options };
      }),
    }));
  }

  /** Cambia entre una y varias respuestas correctas. */
  function toggleMultiple(qIndex: number, isMultiple: boolean) {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => {
        if (i !== qIndex) return q;
        // al volver a "una sola", dejamos solo la primera correcta marcada
        if (!isMultiple) {
          let keptOne = false;
          const options = q.options.map((o) => {
            if (o.is_correct && !keptOne) {
              keptOne = true;
              return o;
            }
            return { ...o, is_correct: false };
          });
          return { ...q, is_multiple: false, options };
        }
        return { ...q, is_multiple: true };
      }),
    }));
  }

  function addQuestion() {
    setForm((prev) => ({ ...prev, questions: [...prev.questions, emptyQuestion()] }));
  }

  function removeQuestion(index: number) {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== index),
    }));
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const target = index + direction;
    setForm((prev) => {
      if (target < 0 || target >= prev.questions.length) return prev;
      const next = [...prev.questions];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, questions: next };
    });
  }

  function addOption(qIndex: number) {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) =>
        i === qIndex ? { ...q, options: [...q.options, { label: "", is_correct: false }] } : q
      ),
    }));
  }

  function removeOption(qIndex: number, oIndex: number) {
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.map((q, i) => {
        if (i !== qIndex) return q;
        const options = q.options.filter((_, j) => j !== oIndex);
        // si al borrar quedan sin correcta, marcamos la primera
        if (!options.some((o) => o.is_correct) && options.length) options[0].is_correct = true;
        return { ...q, options };
      }),
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const draft: QuizDraft = {
      title: form.title,
      certification: form.certification,
      session: form.session,
      cohort: form.cohort || undefined,
      description: form.description || null,
      time_limit_minutes: form.time_limit_minutes ? Number(form.time_limit_minutes) : null,
      is_published: form.is_published,
      questions: form.questions.map((q) => ({
        prompt: q.prompt,
        explanation: q.explanation || null,
        is_multiple: q.is_multiple,
        options: q.options.map((o) => ({ label: o.label, is_correct: o.is_correct })),
      })),
    };

    try {
      const res = await fetch(
        isEdit ? `/api/admin/quizzes/${initial.id}` : "/api/admin/quizzes",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No pudimos guardar el cuestionario.");

      router.push(`/admin/cuestionarios/${data.quiz.id}`);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e, "No pudimos guardar el cuestionario."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* --- Datos del cuestionario --- */}
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Datos del cuestionario</h2>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="title" className="label">
              Titulo
            </label>
            <input
              id="title"
              className="input"
              value={form.title}
              onChange={(e) => patch({ title: e.target.value })}
              placeholder="Repaso de arrays y objetos"
            />
          </div>

          <div>
            <label htmlFor="certification" className="label">
              Certificacion
            </label>
            <input
              id="certification"
              className="input"
              value={form.certification}
              onChange={(e) => patch({ certification: e.target.value })}
              placeholder="Fundamentos de JavaScript"
            />
          </div>

          <div>
            <label htmlFor="session" className="label">
              Sesion
            </label>
            <input
              id="session"
              className="input"
              value={form.session}
              onChange={(e) => patch({ session: e.target.value })}
              placeholder="Sesion 3"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="cohort" className="label">
              Cohorte
            </label>
            <input
              id="cohort"
              className="input"
              value={form.cohort}
              onChange={(e) => patch({ cohort: e.target.value })}
              placeholder="Cohorte 2"
            />
            <p className="mt-1.5 text-xs text-ink-400">
              Los resultados se guardan separados por cohorte. Mas adelante puedes reabrir el
              cuestionario para otra cohorte sin perder estas respuestas.
            </p>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="description" className="label">
              Descripcion <span className="font-normal text-ink-400">(opcional)</span>
            </label>
            <textarea
              id="description"
              className="input min-h-[76px]"
              value={form.description}
              onChange={(e) => patch({ description: e.target.value })}
              placeholder="Que van a ver en este cuestionario"
            />
          </div>

          <div>
            <label htmlFor="time" className="label">
              Tiempo limite en minutos{" "}
              <span className="font-normal text-ink-400">(opcional)</span>
            </label>
            <input
              id="time"
              type="number"
              min={1}
              className="input"
              value={form.time_limit_minutes}
              onChange={(e) => patch({ time_limit_minutes: e.target.value })}
              placeholder="Sin limite"
            />
          </div>

          <div className="flex items-end pb-1">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-ink-900"
                checked={form.is_published}
                onChange={(e) => patch({ is_published: e.target.checked })}
              />
              <span className="font-medium text-ink-700">
                Publicado (visible para las alumnas)
              </span>
            </label>
          </div>
        </div>
      </section>

      {/* --- Preguntas --- */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Preguntas{" "}
            <span className="text-sm font-normal text-ink-500">({form.questions.length})</span>
          </h2>
          <button type="button" onClick={addQuestion} className="btn-secondary">
            + Agregar pregunta
          </button>
        </div>

        {form.questions.map((question, qIndex) => (
          <div key={qIndex} className="card p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-ink-700">Pregunta {qIndex + 1}</h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="btn-ghost px-2 py-1"
                  onClick={() => moveQuestion(qIndex, -1)}
                  disabled={qIndex === 0}
                  title="Subir"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn-ghost px-2 py-1"
                  onClick={() => moveQuestion(qIndex, 1)}
                  disabled={qIndex === form.questions.length - 1}
                  title="Bajar"
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn-danger px-2.5 py-1"
                  onClick={() => removeQuestion(qIndex)}
                  disabled={form.questions.length === 1}
                  title="Eliminar pregunta"
                >
                  Eliminar
                </button>
              </div>
            </div>

            <div className="mt-4">
              <label className="label">Enunciado</label>
              <textarea
                className="input min-h-[68px]"
                value={question.prompt}
                onChange={(e) => updateQuestion(qIndex, { prompt: e.target.value })}
                placeholder="Que metodo agrega un elemento al final de un array?"
              />
            </div>

            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="label mb-0">
                  Opciones{" "}
                  <span className="font-normal text-ink-400">
                    {question.is_multiple
                      ? "— marca todas las correctas"
                      : "— marca la respuesta correcta"}
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-ink-900"
                    checked={question.is_multiple}
                    onChange={(e) => toggleMultiple(qIndex, e.target.checked)}
                  />
                  <span className="font-medium text-ink-700">Varias respuestas correctas</span>
                </label>
              </div>

              <div className="mt-2 space-y-2">
                {question.options.map((option, oIndex) => (
                  <div key={oIndex} className="flex items-center gap-2.5">
                    <input
                      type={question.is_multiple ? "checkbox" : "radio"}
                      name={`correct-${qIndex}`}
                      className={`h-4 w-4 shrink-0 accent-ink-900 ${
                        question.is_multiple ? "rounded" : ""
                      }`}
                      checked={option.is_correct}
                      onChange={() => markCorrect(qIndex, oIndex)}
                      title="Marcar como correcta"
                    />
                    <span className="w-4 shrink-0 text-sm font-bold text-ink-400">
                      {String.fromCharCode(65 + oIndex)}
                    </span>
                    <input
                      className="input flex-1"
                      value={option.label}
                      onChange={(e) => updateOption(qIndex, oIndex, { label: e.target.value })}
                      placeholder={`Opcion ${String.fromCharCode(65 + oIndex)}`}
                    />
                    <button
                      type="button"
                      className="btn-ghost shrink-0 px-2 py-1 text-ink-400"
                      onClick={() => removeOption(qIndex, oIndex)}
                      disabled={question.options.length <= 2}
                      title="Quitar opcion"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="btn-ghost mt-2 px-2 py-1 text-sm"
                onClick={() => addOption(qIndex)}
              >
                + Agregar opcion
              </button>
            </div>

            <div className="mt-4">
              <label className="label">
                Explicacion <span className="font-normal text-ink-400">(opcional)</span>
              </label>
              <textarea
                className="input min-h-[60px]"
                value={question.explanation}
                onChange={(e) => updateQuestion(qIndex, { explanation: e.target.value })}
                placeholder="Se muestra al final, junto con la respuesta correcta."
              />
            </div>
          </div>
        ))}

        <button type="button" onClick={addQuestion} className="btn-secondary w-full">
          + Agregar pregunta
        </button>
      </section>

      {/* --- Guardar --- */}
      <div className="sticky bottom-0 -mx-5 border-t border-ink-200 bg-white/90 px-5 py-4 backdrop-blur">
        {error && <p className="mb-3 text-sm font-semibold text-danger-700">{error}</p>}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => router.push("/admin/cuestionarios")}
          >
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear cuestionario"}
          </button>
        </div>
      </div>
    </form>
  );
}
