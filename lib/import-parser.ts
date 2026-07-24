import type { QuizDraft, QuizDraftQuestion } from "./types";

// Parser de cuestionarios importados. Acepta dos formatos:
//
//  1) JSON con la forma de QuizDraft (ver plantillas en /public/plantillas)
//  2) CSV con estas columnas (el orden no importa, el encabezado si):
//     certificacion, sesion, titulo, pregunta, opcion_a, opcion_b, opcion_c,
//     opcion_d, correcta, explicacion
//
// No toca la base de datos: solo transforma texto en un QuizDraft que la
// pantalla de importar muestra como preview antes de guardar.

export type ParseResult = { draft: QuizDraft } | { error: string };

export function parseQuizFile(raw: string): ParseResult {
  const text = raw.trim();
  if (!text) return { error: "El archivo esta vacio." };

  return text.startsWith("{") || text.startsWith("[") ? parseJson(text) : parseCsv(text);
}

// ---------------------------------------------------------------------
// JSON
// ---------------------------------------------------------------------

function parseJson(text: string): ParseResult {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch (e: any) {
    return { error: `El JSON tiene un error de sintaxis: ${e.message}` };
  }

  if (Array.isArray(data)) {
    return { error: "El JSON debe ser un objeto con los datos del cuestionario, no una lista." };
  }

  const questions = Array.isArray(data.questions ?? data.preguntas)
    ? (data.questions ?? data.preguntas)
    : null;
  if (!questions) return { error: 'Falta la lista "questions" (o "preguntas") en el JSON.' };

  const parsed: QuizDraftQuestion[] = [];

  for (const [i, q] of questions.entries()) {
    const n = i + 1;
    const prompt = String(q.prompt ?? q.pregunta ?? "").trim();
    if (!prompt) return { error: `La pregunta ${n} no tiene enunciado.` };

    const rawOptions = q.options ?? q.opciones;
    if (!Array.isArray(rawOptions) || rawOptions.length < 2) {
      return { error: `La pregunta ${n} necesita al menos 2 opciones.` };
    }

    // dos formas admitidas para marcar la correcta:
    //   a) cada opcion es { label, is_correct }
    //   b) opciones como strings + campo "correcta"/"correctas"
    // En ambas se admite mas de una respuesta correcta.
    let options: { label: string; is_correct: boolean }[];

    if (typeof rawOptions[0] === "string") {
      const answer = q.correctas ?? q.correcta ?? q.correct ?? q.answer;
      const indexes = answerToIndexes(answer, rawOptions.length);
      if (indexes === null || indexes.length === 0) {
        return {
          error: `La pregunta ${n} no indica cual es la correcta. Usa "correcta": "A" (o "correctas": ["A","C"] para varias).`,
        };
      }
      options = rawOptions.map((label: string, j: number) => ({
        label: String(label).trim(),
        is_correct: indexes.includes(j),
      }));
    } else {
      options = rawOptions.map((o: any) => ({
        label: String(o.label ?? o.texto ?? "").trim(),
        is_correct: !!(o.is_correct ?? o.correcta ?? o.correct),
      }));
      const correctCount = options.filter((o) => o.is_correct).length;
      if (correctCount === 0) {
        return { error: `La pregunta ${n} no tiene ninguna opcion marcada como correcta.` };
      }
      if (correctCount === options.length) {
        return { error: `En la pregunta ${n} todas las opciones estan marcadas como correctas.` };
      }
    }

    if (options.some((o) => !o.label)) {
      return { error: `La pregunta ${n} tiene alguna opcion vacia.` };
    }

    const correctCount = options.filter((o) => o.is_correct).length;

    parsed.push({
      prompt,
      explanation: String(q.explanation ?? q.explicacion ?? "").trim() || null,
      is_multiple: !!(q.is_multiple ?? q.multiple) || correctCount > 1,
      options,
    });
  }

  const title = String(data.title ?? data.titulo ?? "").trim();
  const certification = String(data.certification ?? data.certificacion ?? "").trim();
  const session = String(data.session ?? data.sesion ?? "").trim();

  if (!title) return { error: 'Falta el campo "title" (o "titulo").' };
  if (!certification) return { error: 'Falta el campo "certification" (o "certificacion").' };
  if (!session) return { error: 'Falta el campo "session" (o "sesion").' };

  const timeLimit = data.time_limit_minutes ?? data.tiempo_limite_minutos ?? null;

  const cohort = String(data.cohort ?? data.cohorte ?? "").trim();

  return {
    draft: {
      title,
      certification,
      session,
      cohort: cohort || undefined,
      description: String(data.description ?? data.descripcion ?? "").trim() || null,
      time_limit_minutes: timeLimit ? Number(timeLimit) : null,
      is_published: data.is_published ?? true,
      questions: parsed,
    },
  };
}

/** "A" -> 0, "b" -> 1, 1 -> 0, "3" -> 2. Devuelve null si no se entiende. */
function letterToIndex(value: unknown, optionCount: number): number | null {
  if (value === undefined || value === null) return null;

  const text = String(value).trim();
  if (!text) return null;

  if (/^[a-zA-Z]$/.test(text)) {
    const index = text.toUpperCase().charCodeAt(0) - 65;
    return index >= 0 && index < optionCount ? index : null;
  }

  const number = Number(text);
  if (Number.isInteger(number)) {
    // aceptamos tanto 1-based (lo natural al escribirlo a mano) como 0-based
    if (number >= 1 && number <= optionCount) return number - 1;
    if (number === 0) return 0;
  }
  return null;
}

/**
 * Convierte la respuesta correcta en indices de opcion. Admite una sola
 * ("A", 2) o varias, ya sea como array (["A","C"]) o como texto con separadores
 * ("A,C" / "A C" / "A;C"). Devuelve null si algo no se entiende.
 */
function answerToIndexes(value: unknown, optionCount: number): number[] | null {
  if (value === undefined || value === null) return null;

  const parts = Array.isArray(value)
    ? value.map((v) => String(v))
    : String(value).split(/[,;/|\s]+/);

  const indexes: number[] = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const index = letterToIndex(trimmed, optionCount);
    if (index === null) return null; // algo ilegible: mejor avisar que adivinar
    if (!indexes.includes(index)) indexes.push(index);
  }

  return indexes.length ? indexes : null;
}

// ---------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------

/** CSV con comillas dobles, comas y saltos de linea dentro de celdas. */
export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const normalized = text.replace(/\r\n?/g, "\n");

  for (let i = 0; i < normalized.length; i++) {
    const char = normalized[i];

    if (inQuotes) {
      if (char === '"') {
        if (normalized[i + 1] === '"') {
          field += '"'; // comilla escapada
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') inQuotes = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field);
  rows.push(row);

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function parseCsv(text: string): ParseResult {
  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    return { error: "El CSV necesita una fila de encabezados y al menos una pregunta." };
  }

  const headers = rows[0].map(normalizeHeader);
  const get = (row: string[], key: string) => {
    const index = headers.indexOf(key);
    return index === -1 ? "" : (row[index] ?? "").trim();
  };

  const required = ["pregunta", "correcta"];
  const missing = required.filter((h) => !headers.includes(h));
  if (missing.length) {
    return {
      error: `Al CSV le faltan estas columnas: ${missing.join(", ")}. Descarga la plantilla para ver el formato.`,
    };
  }

  // columnas de opciones: opcion_a, opcion_b, ... en el orden en que aparecen
  const optionHeaders = headers.filter((h) => /^opcion_[a-z]$/.test(h)).sort();
  if (optionHeaders.length < 2) {
    return { error: "El CSV necesita al menos las columnas opcion_a y opcion_b." };
  }

  const dataRows = rows.slice(1);
  const questions: QuizDraftQuestion[] = [];

  for (const [i, row] of dataRows.entries()) {
    const n = i + 1;
    const prompt = get(row, "pregunta");
    if (!prompt) continue; // fila vacia, la saltamos

    const labels = optionHeaders.map((h) => get(row, h)).filter((label) => label !== "");
    if (labels.length < 2) return { error: `La pregunta ${n} tiene menos de 2 opciones.` };

    // "correcta" admite varias: "A", "A,C", "A C"...
    const raw = get(row, "correcta");
    const indexes = answerToIndexes(raw, labels.length);
    if (indexes === null || indexes.length === 0) {
      return {
        error: `En la pregunta ${n} la columna "correcta" dice "${raw}", que no coincide con ninguna opcion. Usa A, B, C… (o "A,C" para varias).`,
      };
    }
    if (indexes.length === labels.length) {
      return { error: `En la pregunta ${n} estan marcadas como correctas todas las opciones.` };
    }

    questions.push({
      prompt,
      explanation: get(row, "explicacion") || null,
      is_multiple: indexes.length > 1,
      options: labels.map((label, j) => ({ label, is_correct: indexes.includes(j) })),
    });
  }

  if (!questions.length) return { error: "No encontramos ninguna pregunta en el CSV." };

  const first = dataRows[0];
  const certification = get(first, "certificacion");
  const session = get(first, "sesion");
  const title = get(first, "titulo") || `${certification} — ${session}`.trim();

  if (!certification) return { error: 'El CSV necesita una columna "certificacion".' };
  if (!session) return { error: 'El CSV necesita una columna "sesion".' };

  const timeLimit = get(first, "tiempo_limite_minutos");
  const cohort = get(first, "cohorte") || get(first, "cohort");

  return {
    draft: {
      title,
      certification,
      session,
      cohort: cohort || undefined,
      description: get(first, "descripcion") || null,
      time_limit_minutes: timeLimit ? Number(timeLimit) : null,
      is_published: true,
      questions,
    },
  };
}
