// Tipos y valores por defecto del formulario de cuestionario.
//
// Este archivo NO lleva "use client" ni "server-only" a proposito: lo usan
// tanto paginas de servidor (para armar el formulario en blanco con la
// cohorte por defecto) como el componente de cliente QuizForm. Si blankForm
// viviera dentro de QuizForm.tsx (que es "use client"), llamarla desde un
// server component rompe en build de produccion con
// "TypeError: (0, s.T) is not a function" -- Next.js convierte los exports
// de un modulo "use client" en referencias opacas cuando se importan desde
// el servidor, no en la funcion real.

export type DraftOption = { label: string; is_correct: boolean };

export type DraftQuestion = {
  prompt: string;
  explanation: string;
  is_multiple: boolean;
  options: DraftOption[];
};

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

export function emptyQuestion(): DraftQuestion {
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
