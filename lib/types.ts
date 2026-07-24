// Tipos compartidos entre servidor y cliente.
// Regla importante: los tipos que terminan en `Public` son los unicos que
// pueden viajar al navegador de la alumna, y nunca incluyen `is_correct`.

export type Quiz = {
  id: string;
  slug: string;
  title: string;
  certification: string;
  session: string;
  cohort: string;
  description: string | null;
  time_limit_minutes: number | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

export type Question = {
  id: string;
  quiz_id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  is_multiple: boolean;
};

export type Option = {
  id: string;
  question_id: string;
  position: number;
  label: string;
  is_correct: boolean;
};

export type Attempt = {
  id: string;
  quiz_id: string;
  student_name: string;
  student_email: string;
  cohort: string;
  started_at: string;
  submitted_at: string | null;
  score: number | null;
  total: number | null;
};

export type Answer = {
  id: string;
  attempt_id: string;
  question_id: string;
  option_ids: string[];
  is_correct: boolean;
};

// --- Formas que SI se mandan al navegador durante el cuestionario ---------

export type OptionPublic = {
  id: string;
  label: string;
};

export type QuestionPublic = {
  id: string;
  position: number;
  prompt: string;
  is_multiple: boolean;
  options: OptionPublic[];
};

export type QuizPublic = {
  id: string;
  slug: string;
  title: string;
  certification: string;
  session: string;
  description: string | null;
  time_limit_minutes: number | null;
  questions: QuestionPublic[];
};

// --- Formas que se mandan al mostrar los resultados ----------------------

export type QuestionResult = {
  question_id: string;
  position: number;
  prompt: string;
  explanation: string | null;
  is_multiple: boolean;
  selected_option_ids: string[];
  correct_option_ids: string[];
  is_correct: boolean;
  options: { id: string; label: string; is_correct: boolean }[];
};

export type AttemptResult = {
  attempt: {
    id: string;
    student_name: string;
    student_email: string;
    cohort: string;
    submitted_at: string | null;
    score: number;
    total: number;
  };
  quiz: {
    id: string;
    slug: string;
    title: string;
    certification: string;
    session: string;
  };
  questions: QuestionResult[];
};

// --- Estadisticas para el panel admin ------------------------------------

export type QuestionStat = {
  question_id: string;
  position: number;
  prompt: string;
  total_respuestas: number;
  correctas: number;
  porcentaje_acierto: number | null;
};

// --- Forma del cuestionario para crear / importar -------------------------

export type QuizDraftOption = {
  label: string;
  is_correct: boolean;
};

export type QuizDraftQuestion = {
  prompt: string;
  explanation?: string | null;
  is_multiple?: boolean;
  options: QuizDraftOption[];
};

export type QuizDraft = {
  title: string;
  certification: string;
  session: string;
  cohort?: string;
  description?: string | null;
  time_limit_minutes?: number | null;
  is_published?: boolean;
  questions: QuizDraftQuestion[];
};
