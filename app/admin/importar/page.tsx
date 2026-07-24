"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { parseQuizFile } from "@/lib/import-parser";
import type { QuizDraft } from "@/lib/types";
import { errorMessage } from "@/lib/errors";

export default function ImportarPage() {
  const router = useRouter();

  const [text, setText] = useState("");
  const [draft, setDraft] = useState<QuizDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  function analyze(content: string) {
    const result = parseQuizFile(content);
    if ("error" in result) {
      setDraft(null);
      setError(result.error);
    } else {
      setDraft(result.draft);
      setError(null);
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    setFileName(file.name);
    setText(content);
    analyze(content);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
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
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Importar cuestionario</h1>
        <p className="mt-1.5 text-sm text-ink-600">
          Sube un archivo JSON o CSV con las preguntas ya escritas, o pega el contenido abajo. Te
          mostramos como quedaria antes de guardar nada.
        </p>
      </header>

      {/* Plantillas */}
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="font-semibold">No sabes el formato?</p>
          <p className="mt-0.5 text-sm text-ink-600">
            Descarga una plantilla, llenala y subela aqui.
          </p>
        </div>
        <div className="flex gap-2">
          <a href="/plantillas/plantilla.csv" download className="btn-secondary">
            Plantilla CSV
          </a>
          <a href="/plantillas/plantilla.json" download className="btn-secondary">
            Plantilla JSON
          </a>
        </div>
      </div>

      {/* Entrada */}
      <div className="card p-6">
        <label className="label">Archivo</label>
        <input
          type="file"
          accept=".json,.csv,.txt,application/json,text/csv,text/plain"
          onChange={handleFile}
          className="block w-full text-sm text-ink-600 file:mr-3 file:rounded-lg file:border-0
                     file:bg-brand-400 file:px-4 file:py-2 file:text-sm file:font-bold
                     file:text-ink-900 hover:file:bg-brand-300"
        />
        {fileName && <p className="mt-2 text-xs text-ink-500">Archivo cargado: {fileName}</p>}

        <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-ink-400">
          <span className="h-px flex-1 bg-ink-200" />o pega el contenido
          <span className="h-px flex-1 bg-ink-200" />
        </div>

        <textarea
          className="input min-h-[200px] font-mono text-xs"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFileName(null);
            if (e.target.value.trim()) analyze(e.target.value);
            else {
              setDraft(null);
              setError(null);
            }
          }}
          placeholder={'{\n  "certificacion": "…",\n  "sesion": "…",\n  "titulo": "…",\n  "preguntas": [ … ]\n}'}
        />
      </div>

      {error && (
        <div className="card mt-5 border-danger-200 bg-danger-50 p-5">
          <p className="font-bold text-danger-800">Revisa el archivo</p>
          <p className="mt-1 text-sm text-danger-700">{error}</p>
        </div>
      )}

      {/* Preview */}
      {draft && (
        <div className="mt-5">
          <div className="card p-6">
            <div className="flex items-center gap-2">
              <span className="badge bg-success-100 text-success-800">Listo para guardar</span>
            </div>

            <h2 className="mt-3 text-xl font-bold tracking-tight">{draft.title}</h2>
            <p className="mt-1 text-sm text-ink-500">
              {draft.certification} · {draft.session}
              {draft.cohort ? ` · ${draft.cohort}` : ""} · {draft.questions.length}{" "}
              {draft.questions.length === 1 ? "pregunta" : "preguntas"}
              {draft.time_limit_minutes ? ` · ${draft.time_limit_minutes} min` : ""}
            </p>

            <ol className="mt-5 space-y-4">
              {draft.questions.map((q, i) => (
                <li key={i} className="rounded-xl border border-ink-200 p-4">
                  <p className="font-medium leading-snug">
                    <span className="mr-2 text-ink-400">{i + 1}.</span>
                    {q.prompt}
                    {q.is_multiple && (
                      <span className="ml-2 align-middle text-xs font-bold text-ink-400">
                        (varias respuestas)
                      </span>
                    )}
                  </p>
                  <ul className="mt-2.5 space-y-1 text-sm">
                    {q.options.map((o, j) => (
                      <li
                        key={j}
                        className={
                          o.is_correct ? "font-bold text-success-700" : "text-ink-600"
                        }
                      >
                        {String.fromCharCode(65 + j)}. {o.label}
                        {o.is_correct && " ✓"}
                      </li>
                    ))}
                  </ul>
                  {q.explanation && (
                    <p className="mt-2.5 rounded-lg bg-ink-50 p-3 text-sm text-ink-600">
                      {q.explanation}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Link href="/admin/cuestionarios" className="btn-secondary">
              Cancelar
            </Link>
            <button onClick={save} className="btn-primary" disabled={saving}>
              {saving ? "Guardando…" : `Guardar cuestionario (${draft.questions.length} preguntas)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
