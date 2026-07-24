import "server-only";

import { getSupabase } from "./supabase";
import { slugify, shortId, sameIdSet } from "./utils";
import type {
  Quiz,
  Question,
  Option,
  QuizDraft,
  QuizPublic,
  AttemptResult,
  QuestionResult,
  Attempt,
  Answer,
  QuestionStat,
} from "./types";

export type { QuestionStat } from "./types";

/** Cohorte que se propone por defecto al crear un cuestionario. */
export const DEFAULT_COHORT = process.env.DEFAULT_COHORT?.trim() || "Cohorte 2";

// =====================================================================
// Lectura
// =====================================================================

export type QuizSummary = Quiz & {
  question_count: number;
  attempt_count: number;
};

export async function listQuizzes(): Promise<QuizSummary[]> {
  const db = getSupabase();

  const { data: quizzes, error } = await db
    .from("quizzes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  if (!quizzes?.length) return [];

  const ids = quizzes.map((q) => q.id);

  const [{ data: questions }, { data: attempts }] = await Promise.all([
    db.from("questions").select("quiz_id").in("quiz_id", ids),
    db.from("attempts").select("quiz_id").in("quiz_id", ids).not("submitted_at", "is", null),
  ]);

  const countBy = (rows: { quiz_id: string }[] | null) => {
    const map = new Map<string, number>();
    for (const row of rows ?? []) map.set(row.quiz_id, (map.get(row.quiz_id) ?? 0) + 1);
    return map;
  };

  const qCount = countBy(questions);
  const aCount = countBy(attempts);

  return quizzes.map((q) => ({
    ...(q as Quiz),
    question_count: qCount.get(q.id) ?? 0,
    attempt_count: aCount.get(q.id) ?? 0,
  }));
}

export async function listPublishedQuizzes(): Promise<QuizSummary[]> {
  const all = await listQuizzes();
  return all.filter((q) => q.is_published && q.question_count > 0);
}

/**
 * Cuestionario tal como lo ve la alumna: SIN el campo is_correct.
 * Esta es la unica forma en la que un cuestionario sale hacia el navegador
 * mientras se esta respondiendo.
 */
export async function getQuizPublicBySlug(slug: string): Promise<QuizPublic | null> {
  const db = getSupabase();

  const { data: quiz } = await db.from("quizzes").select("*").eq("slug", slug).maybeSingle();
  if (!quiz) return null;

  const { data: questions } = await db
    .from("questions")
    .select("id, position, prompt, is_multiple")
    .eq("quiz_id", quiz.id)
    .order("position");

  const questionRows = (questions ?? []) as Pick<
    Question,
    "id" | "position" | "prompt" | "is_multiple"
  >[];
  const questionIds = questionRows.map((q) => q.id);

  const optionRows = questionIds.length
    ? (((
        await db
          .from("options")
          .select("id, question_id, position, label") // <- is_correct queda fuera a proposito
          .in("question_id", questionIds)
          .order("position")
      ).data ?? []) as Omit<Option, "is_correct">[])
    : [];

  return {
    id: quiz.id,
    slug: quiz.slug,
    title: quiz.title,
    certification: quiz.certification,
    session: quiz.session,
    description: quiz.description,
    time_limit_minutes: quiz.time_limit_minutes,
    questions: questionRows.map((q) => ({
      id: q.id,
      position: q.position,
      prompt: q.prompt,
      is_multiple: q.is_multiple,
      options: optionRows
        .filter((o) => o.question_id === q.id)
        .map((o) => ({ id: o.id, label: o.label })),
    })),
  };
}

export type QuizFull = Quiz & {
  questions: {
    id: string;
    position: number;
    prompt: string;
    explanation: string | null;
    is_multiple: boolean;
    options: { id: string; position: number; label: string; is_correct: boolean }[];
  }[];
};

/** Cuestionario completo CON respuestas correctas. Solo para el panel admin. */
export async function getQuizFull(id: string): Promise<QuizFull | null> {
  const db = getSupabase();

  const { data: quiz } = await db.from("quizzes").select("*").eq("id", id).maybeSingle();
  if (!quiz) return null;

  const { data: questions } = await db
    .from("questions")
    .select("*")
    .eq("quiz_id", id)
    .order("position");

  const questionRows = (questions ?? []) as Question[];
  const questionIds = questionRows.map((q) => q.id);

  const optionRows = questionIds.length
    ? (((
        await db.from("options").select("*").in("question_id", questionIds).order("position")
      ).data ?? []) as Option[])
    : [];

  return {
    ...(quiz as Quiz),
    questions: questionRows.map((q) => ({
      id: q.id,
      position: q.position,
      prompt: q.prompt,
      explanation: q.explanation,
      is_multiple: q.is_multiple,
      options: optionRows
        .filter((o) => o.question_id === q.id)
        .map((o) => ({
          id: o.id,
          position: o.position,
          label: o.label,
          is_correct: o.is_correct,
        })),
    })),
  };
}

// =====================================================================
// Escritura de cuestionarios
// =====================================================================

function validateDraft(draft: QuizDraft): string | null {
  if (!draft.title?.trim()) return "El cuestionario necesita un titulo.";
  if (!draft.certification?.trim()) return "Falta indicar la certificacion.";
  if (!draft.session?.trim()) return "Falta indicar la sesion.";
  if (!draft.questions?.length) return "El cuestionario necesita al menos una pregunta.";

  for (const [i, q] of draft.questions.entries()) {
    const n = i + 1;
    if (!q.prompt?.trim()) return `La pregunta ${n} esta vacia.`;

    const opts = (q.options ?? []).filter((o) => o.label?.trim());
    if (opts.length < 2) return `La pregunta ${n} necesita al menos 2 opciones.`;

    const correct = opts.filter((o) => o.is_correct);
    if (correct.length === 0) return `La pregunta ${n} no tiene marcada ninguna respuesta correcta.`;
    if (correct.length === opts.length) {
      return `En la pregunta ${n} todas las opciones estan marcadas como correctas.`;
    }
    if (correct.length > 1 && !q.is_multiple) {
      return `La pregunta ${n} tiene varias respuestas correctas, pero no esta marcada como de respuesta multiple.`;
    }
  }
  return null;
}

async function uniqueSlug(base: string): Promise<string> {
  const db = getSupabase();
  const root = slugify(base) || "cuestionario";

  for (let i = 0; i < 10; i++) {
    const candidate = `${root}-${shortId()}`;
    const { data } = await db.from("quizzes").select("id").eq("slug", candidate).maybeSingle();
    if (!data) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/** Inserta preguntas + opciones de un draft en un quiz ya existente. */
async function insertQuestions(quizId: string, draft: QuizDraft) {
  const db = getSupabase();

  const questionRows = draft.questions.map((q, i) => {
    const correctCount = q.options.filter((o) => o.label?.trim() && o.is_correct).length;
    return {
      quiz_id: quizId,
      position: i + 1,
      prompt: q.prompt.trim(),
      explanation: q.explanation?.trim() ? q.explanation.trim() : null,
      // si vienen varias correctas la pregunta es multiple si o si
      is_multiple: !!q.is_multiple || correctCount > 1,
    };
  });

  const { data: inserted, error } = await db
    .from("questions")
    .insert(questionRows)
    .select("id, position");
  if (error) throw error;

  const byPosition = new Map((inserted ?? []).map((r) => [r.position, r.id]));

  const optionRows = draft.questions.flatMap((q, i) => {
    const questionId = byPosition.get(i + 1);
    if (!questionId) return [];
    return q.options
      .filter((o) => o.label?.trim())
      .map((o, j) => ({
        question_id: questionId,
        position: j + 1,
        label: o.label.trim(),
        is_correct: !!o.is_correct,
      }));
  });

  if (optionRows.length) {
    const { error: optError } = await db.from("options").insert(optionRows);
    if (optError) throw optError;
  }
}

export async function createQuiz(draft: QuizDraft): Promise<{ quiz: Quiz } | { error: string }> {
  const problem = validateDraft(draft);
  if (problem) return { error: problem };

  const db = getSupabase();
  const slug = await uniqueSlug(draft.title);

  const { data: quiz, error } = await db
    .from("quizzes")
    .insert({
      slug,
      title: draft.title.trim(),
      certification: draft.certification.trim(),
      session: draft.session.trim(),
      cohort: draft.cohort?.trim() || DEFAULT_COHORT,
      description: draft.description?.trim() || null,
      time_limit_minutes: draft.time_limit_minutes ?? null,
      is_published: draft.is_published ?? true,
    })
    .select("*")
    .single();

  if (error) throw error;

  try {
    await insertQuestions(quiz.id, draft);
  } catch (e) {
    // si algo falla a medias, no dejamos un cuestionario roto dando vueltas
    await db.from("quizzes").delete().eq("id", quiz.id);
    throw e;
  }

  return { quiz: quiz as Quiz };
}

/** Reemplaza por completo las preguntas de un cuestionario existente. */
export async function updateQuiz(
  id: string,
  draft: QuizDraft
): Promise<{ quiz: Quiz } | { error: string }> {
  const problem = validateDraft(draft);
  if (problem) return { error: problem };

  const db = getSupabase();

  const { data: quiz, error } = await db
    .from("quizzes")
    .update({
      title: draft.title.trim(),
      certification: draft.certification.trim(),
      session: draft.session.trim(),
      cohort: draft.cohort?.trim() || DEFAULT_COHORT,
      description: draft.description?.trim() || null,
      time_limit_minutes: draft.time_limit_minutes ?? null,
      is_published: draft.is_published ?? true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;

  // borrar preguntas viejas (cascade se lleva opciones y respuestas asociadas)
  await db.from("questions").delete().eq("quiz_id", id);
  await insertQuestions(id, draft);

  return { quiz: quiz as Quiz };
}

export async function deleteQuiz(id: string): Promise<void> {
  const db = getSupabase();
  const { error } = await db.from("quizzes").delete().eq("id", id);
  if (error) throw error;
}

export async function setPublished(id: string, isPublished: boolean): Promise<void> {
  const db = getSupabase();
  const { error } = await db
    .from("quizzes")
    .update({ is_published: isPublished, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/**
 * Vuelve a abrir un cuestionario, ahora para otra cohorte.
 * Los intentos anteriores no se tocan: quedan guardados con la cohorte que
 * tenian, asi que los resultados de cada grupo se ven por separado.
 */
export async function reopenForCohort(
  id: string,
  cohort: string
): Promise<{ ok: true } | { error: string }> {
  const trimmed = cohort.trim();
  if (!trimmed) return { error: "Escribe el nombre de la cohorte." };

  const db = getSupabase();
  const { error } = await db
    .from("quizzes")
    .update({ cohort: trimmed, is_published: true, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;

  return { ok: true };
}

// =====================================================================
// Intentos
// =====================================================================

export async function startAttempt(
  quizId: string,
  studentName: string,
  studentEmail: string,
  cohort: string
): Promise<Attempt> {
  const db = getSupabase();
  const { data, error } = await db
    .from("attempts")
    .insert({
      quiz_id: quizId,
      student_name: studentName.trim(),
      student_email: studentEmail.trim().toLowerCase(),
      cohort,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as Attempt;
}

export type SubmittedAnswer = { question_id: string; option_ids: string[] };

/**
 * Califica en el servidor. El navegador solo manda que opciones eligio;
 * quien decide si esta bien o mal es siempre esta funcion.
 *
 * En preguntas de respuesta multiple se exige el conjunto exacto: marcar de
 * mas o de menos cuenta como incorrecta. No hay puntaje parcial.
 */
export async function submitAttempt(
  attemptId: string,
  responses: SubmittedAnswer[]
): Promise<{ score: number; total: number } | { error: string }> {
  const db = getSupabase();

  const { data: attempt } = await db.from("attempts").select("*").eq("id", attemptId).maybeSingle();
  if (!attempt) return { error: "No encontramos ese intento." };
  if (attempt.submitted_at) return { error: "Este intento ya fue entregado." };

  const { data: questions } = await db
    .from("questions")
    .select("id")
    .eq("quiz_id", attempt.quiz_id)
    .order("position");

  const questionIds = (questions ?? []).map((q) => q.id);
  const optionRows = questionIds.length
    ? (((
        await db.from("options").select("id, question_id, is_correct").in("question_id", questionIds)
      ).data ?? []) as Pick<Option, "id" | "question_id" | "is_correct">[])
    : [];

  // opciones correctas de cada pregunta
  const correctByQuestion = new Map<string, string[]>();
  // opciones validas de cada pregunta, para descartar ids inventados
  const validByQuestion = new Map<string, Set<string>>();

  for (const o of optionRows) {
    if (!validByQuestion.has(o.question_id)) validByQuestion.set(o.question_id, new Set());
    validByQuestion.get(o.question_id)!.add(o.id);

    if (o.is_correct) {
      if (!correctByQuestion.has(o.question_id)) correctByQuestion.set(o.question_id, []);
      correctByQuestion.get(o.question_id)!.push(o.id);
    }
  }

  const chosenByQuestion = new Map<string, string[]>();
  for (const r of responses) chosenByQuestion.set(r.question_id, r.option_ids ?? []);

  const answerRows = questionIds.map((qid) => {
    const valid = validByQuestion.get(qid) ?? new Set<string>();
    const chosen = (chosenByQuestion.get(qid) ?? []).filter((id) => valid.has(id));
    const correct = correctByQuestion.get(qid) ?? [];

    return {
      attempt_id: attemptId,
      question_id: qid,
      option_ids: chosen,
      is_correct: chosen.length > 0 && sameIdSet(chosen, correct),
    };
  });

  if (answerRows.length) {
    const { error } = await db
      .from("answers")
      .upsert(answerRows, { onConflict: "attempt_id,question_id" });
    if (error) throw error;
  }

  const score = answerRows.filter((a) => a.is_correct).length;
  const total = answerRows.length;

  const { error: updateError } = await db
    .from("attempts")
    .update({ submitted_at: new Date().toISOString(), score, total })
    .eq("id", attemptId);
  if (updateError) throw updateError;

  return { score, total };
}

/** Resultado detallado: que respondio, cual era la correcta y la explicacion. */
export async function getAttemptResult(attemptId: string): Promise<AttemptResult | null> {
  const db = getSupabase();

  const { data: attempt } = await db.from("attempts").select("*").eq("id", attemptId).maybeSingle();
  if (!attempt) return null;

  const { data: quiz } = await db
    .from("quizzes")
    .select("id, slug, title, certification, session")
    .eq("id", attempt.quiz_id)
    .maybeSingle();
  if (!quiz) return null;

  const { data: questions } = await db
    .from("questions")
    .select("*")
    .eq("quiz_id", attempt.quiz_id)
    .order("position");

  const questionRows = (questions ?? []) as Question[];
  const questionIds = questionRows.map((q) => q.id);

  const [optionsResult, answersResult] = await Promise.all([
    questionIds.length
      ? db.from("options").select("*").in("question_id", questionIds).order("position")
      : Promise.resolve({ data: [] }),
    db.from("answers").select("*").eq("attempt_id", attemptId),
  ]);

  const optionRows = (optionsResult.data ?? []) as Option[];
  const answerRows = (answersResult.data ?? []) as Answer[];
  const answerByQuestion = new Map(answerRows.map((a) => [a.question_id, a]));

  const questionResults: QuestionResult[] = questionRows.map((q) => {
    const opts = optionRows.filter((o) => o.question_id === q.id);
    const answer = answerByQuestion.get(q.id);
    return {
      question_id: q.id,
      position: q.position,
      prompt: q.prompt,
      explanation: q.explanation,
      is_multiple: q.is_multiple,
      selected_option_ids: answer?.option_ids ?? [],
      correct_option_ids: opts.filter((o) => o.is_correct).map((o) => o.id),
      is_correct: !!answer?.is_correct,
      options: opts.map((o) => ({ id: o.id, label: o.label, is_correct: o.is_correct })),
    };
  });

  return {
    attempt: {
      id: attempt.id,
      student_name: attempt.student_name,
      student_email: attempt.student_email,
      cohort: attempt.cohort,
      submitted_at: attempt.submitted_at,
      score: attempt.score ?? questionResults.filter((q) => q.is_correct).length,
      total: attempt.total ?? questionResults.length,
    },
    quiz: quiz as AttemptResult["quiz"],
    questions: questionResults,
  };
}

/** Intentos entregados. Si se pasa `cohort`, solo los de esa cohorte. */
export async function listAttempts(quizId: string, cohort?: string): Promise<Attempt[]> {
  const db = getSupabase();

  let query = db
    .from("attempts")
    .select("*")
    .eq("quiz_id", quizId)
    .not("submitted_at", "is", null);

  if (cohort) query = query.eq("cohort", cohort);

  const { data, error } = await query.order("submitted_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Attempt[];
}

/** Cohortes que ya respondieron este cuestionario, de la mas reciente a la mas vieja. */
export async function listCohorts(quizId: string): Promise<string[]> {
  const db = getSupabase();
  const { data, error } = await db
    .from("attempts")
    .select("cohort, submitted_at")
    .eq("quiz_id", quizId)
    .not("submitted_at", "is", null)
    .order("submitted_at", { ascending: false });
  if (error) throw error;

  const seen: string[] = [];
  for (const row of (data ?? []) as { cohort: string }[]) {
    if (!seen.includes(row.cohort)) seen.push(row.cohort);
  }
  return seen;
}

/**
 * Porcentaje de acierto por pregunta. Se calcula aqui (y no en una vista SQL)
 * para poder filtrar por cohorte sin complicar el esquema.
 */
export async function getQuestionStats(
  quizId: string,
  cohort?: string
): Promise<QuestionStat[]> {
  const db = getSupabase();

  const { data: questions } = await db
    .from("questions")
    .select("id, position, prompt")
    .eq("quiz_id", quizId)
    .order("position");

  const questionRows = (questions ?? []) as Pick<Question, "id" | "position" | "prompt">[];
  if (!questionRows.length) return [];

  const attempts = await listAttempts(quizId, cohort);
  const attemptIds = attempts.map((a) => a.id);

  const answerRows = attemptIds.length
    ? (((await db.from("answers").select("question_id, is_correct").in("attempt_id", attemptIds))
        .data ?? []) as Pick<Answer, "question_id" | "is_correct">[])
    : [];

  const totals = new Map<string, { total: number; correct: number }>();
  for (const answer of answerRows) {
    const bucket = totals.get(answer.question_id) ?? { total: 0, correct: 0 };
    bucket.total += 1;
    if (answer.is_correct) bucket.correct += 1;
    totals.set(answer.question_id, bucket);
  }

  return questionRows.map((q) => {
    const bucket = totals.get(q.id) ?? { total: 0, correct: 0 };
    return {
      question_id: q.id,
      position: q.position,
      prompt: q.prompt,
      total_respuestas: bucket.total,
      correctas: bucket.correct,
      porcentaje_acierto:
        bucket.total === 0 ? null : Math.round((100 * bucket.correct) / bucket.total),
    };
  });
}

// =====================================================================
// Exportar resultados a CSV
// =====================================================================

export type QuizExportData = {
  quiz: { title: string; certification: string; session: string };
  questions: { id: string; position: number; prompt: string }[];
  rows: {
    student_name: string;
    student_email: string;
    cohort: string;
    score: number;
    total: number;
    submitted_at: string | null;
    /** question_id -> texto listo para mostrar (opciones elegidas, con nota si esta mal) */
    answers: Map<string, string>;
  }[];
};

/** Junta todo lo necesario para el CSV de resultados en el menor numero de consultas. */
export async function getQuizExportData(
  quizId: string,
  cohort?: string
): Promise<QuizExportData | null> {
  const db = getSupabase();

  const { data: quiz } = await db
    .from("quizzes")
    .select("title, certification, session")
    .eq("id", quizId)
    .maybeSingle();
  if (!quiz) return null;

  const { data: questionRows } = await db
    .from("questions")
    .select("id, position, prompt")
    .eq("quiz_id", quizId)
    .order("position");
  const questions = (questionRows ?? []) as { id: string; position: number; prompt: string }[];
  const questionIds = questions.map((q) => q.id);

  const optionRows = questionIds.length
    ? (((await db.from("options").select("id, label").in("question_id", questionIds)).data ??
        []) as { id: string; label: string }[])
    : [];
  const labelByOption = new Map(optionRows.map((o) => [o.id, o.label]));

  const attempts = await listAttempts(quizId, cohort);
  const attemptIds = attempts.map((a) => a.id);

  const answerRows = attemptIds.length
    ? (((
        await db
          .from("answers")
          .select("attempt_id, question_id, option_ids, is_correct")
          .in("attempt_id", attemptIds)
      ).data ?? []) as (Pick<Answer, "question_id" | "is_correct"> & {
        attempt_id: string;
        option_ids: string[];
      })[])
    : [];

  const answersByAttempt = new Map<string, Map<string, string>>();
  for (const a of answerRows) {
    const labels = (a.option_ids ?? [])
      .map((id) => labelByOption.get(id))
      .filter((label): label is string => !!label);

    let text = labels.length ? labels.join(" / ") : "Sin responder";
    if (labels.length && !a.is_correct) text += " (incorrecta)";

    if (!answersByAttempt.has(a.attempt_id)) answersByAttempt.set(a.attempt_id, new Map());
    answersByAttempt.get(a.attempt_id)!.set(a.question_id, text);
  }

  return {
    quiz: quiz as { title: string; certification: string; session: string },
    questions,
    rows: attempts.map((a) => ({
      student_name: a.student_name,
      student_email: a.student_email,
      cohort: a.cohort,
      score: a.score ?? 0,
      total: a.total ?? questions.length,
      submitted_at: a.submitted_at,
      answers: answersByAttempt.get(a.id) ?? new Map(),
    })),
  };
}
