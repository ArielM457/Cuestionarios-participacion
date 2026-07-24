-- =====================================================================
-- Plataforma de Cuestionarios - Laboratoria
-- Pega este archivo completo en:  Supabase -> SQL Editor -> New query -> Run
--
-- Es idempotente: puedes volver a correrlo siempre que actualices el
-- proyecto y se encarga de agregar lo que falte sin perder datos.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Cuestionarios
-- ---------------------------------------------------------------------
create table if not exists quizzes (
  id                  uuid primary key default gen_random_uuid(),
  slug                text unique not null,
  title               text not null,
  certification       text not null,
  session             text not null,
  description         text,
  time_limit_minutes  integer,               -- null = sin limite de tiempo
  is_published        boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- Cohorte para la que esta abierto el cuestionario ahora mismo.
-- Al reabrirlo para una cohorte nueva se cambia este valor, y los intentos
-- nuevos quedan separados de los de la cohorte anterior.
alter table quizzes add column if not exists cohort text not null default 'Cohorte 1';

-- ---------------------------------------------------------------------
-- Preguntas
-- ---------------------------------------------------------------------
create table if not exists questions (
  id           uuid primary key default gen_random_uuid(),
  quiz_id      uuid not null references quizzes(id) on delete cascade,
  position     integer not null,
  prompt       text not null,
  explanation  text,                          -- opcional
  created_at   timestamptz not null default now()
);

-- true = la pregunta admite marcar varias opciones a la vez
alter table questions add column if not exists is_multiple boolean not null default false;

create index if not exists questions_quiz_id_idx on questions(quiz_id, position);

-- ---------------------------------------------------------------------
-- Opciones de respuesta
-- ---------------------------------------------------------------------
-- Puede haber mas de una opcion con is_correct = true.
create table if not exists options (
  id           uuid primary key default gen_random_uuid(),
  question_id  uuid not null references questions(id) on delete cascade,
  position     integer not null,
  label        text not null,
  is_correct   boolean not null default false
);

create index if not exists options_question_id_idx on options(question_id, position);

-- ---------------------------------------------------------------------
-- Intentos (una persona resolviendo un cuestionario)
-- ---------------------------------------------------------------------
create table if not exists attempts (
  id             uuid primary key default gen_random_uuid(),
  quiz_id        uuid not null references quizzes(id) on delete cascade,
  student_name   text not null,
  student_email  text not null,
  started_at     timestamptz not null default now(),
  submitted_at   timestamptz,
  score          integer,                     -- respuestas correctas
  total          integer                      -- total de preguntas
);

-- Foto de la cohorte en el momento de responder. Se guarda aqui (y no solo
-- en quizzes) para que al reabrir el cuestionario para otra cohorte los
-- resultados viejos sigan atribuidos a la cohorte que los respondio.
alter table attempts add column if not exists cohort text not null default 'Cohorte 1';

create index if not exists attempts_quiz_id_idx on attempts(quiz_id, submitted_at desc);
create index if not exists attempts_email_idx  on attempts(student_email);
create index if not exists attempts_cohort_idx on attempts(quiz_id, cohort);

-- ---------------------------------------------------------------------
-- Respuestas individuales
-- ---------------------------------------------------------------------
create table if not exists answers (
  id           uuid primary key default gen_random_uuid(),
  attempt_id   uuid not null references attempts(id) on delete cascade,
  question_id  uuid not null references questions(id) on delete cascade,
  is_correct   boolean not null default false,
  unique (attempt_id, question_id)
);

-- Una fila por pregunta, con TODAS las opciones que marco la persona.
-- Array vacio = no respondio.
alter table answers add column if not exists option_ids uuid[] not null default '{}';

-- Migracion desde la version anterior, que guardaba una sola opcion.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_name = 'answers' and column_name = 'option_id'
  ) then
    update answers
       set option_ids = array[option_id]
     where option_id is not null
       and option_ids = '{}';

    alter table answers drop column option_id;
  end if;
end $$;

create index if not exists answers_attempt_id_idx  on answers(attempt_id);
create index if not exists answers_question_id_idx on answers(question_id);

-- ---------------------------------------------------------------------
-- Seguridad
-- ---------------------------------------------------------------------
-- Activamos RLS y NO creamos ninguna policy publica a proposito.
-- Toda la app entra por el servidor de Next.js con la SERVICE_ROLE_KEY,
-- que ignora RLS. Asi la respuesta correcta (options.is_correct) nunca
-- viaja al navegador de la alumna y no se puede hacer trampa con devtools.
alter table quizzes   enable row level security;
alter table questions enable row level security;
alter table options   enable row level security;
alter table attempts  enable row level security;
alter table answers   enable row level security;

-- ---------------------------------------------------------------------
-- Limpieza de versiones anteriores
-- ---------------------------------------------------------------------
-- El porcentaje de acierto por pregunta ahora se calcula en la app
-- (lib/queries.ts), que ademas sabe filtrar por cohorte.
drop view if exists question_stats;
