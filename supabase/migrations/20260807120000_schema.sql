-- ===========================================================================
-- Tenfer — 01. Schema
-- ===========================================================================
-- Convenções desta migration:
--  * `order_index`, nunca `order` — ORDER é palavra reservada no Postgres.
--  * chaves primárias em uuid (gen_random_uuid), não serial: o app pode gerar
--    o id antes de salvar, e ids não vazam quantos registros existem.
--  * `timestamptz` sempre, nunca `timestamp` — guarda o fuso e não erra
--    quando o horário de verão ou o servidor mudam.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- subjects — as matérias do curso
-- ---------------------------------------------------------------------------
create table if not exists public.subjects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(btrim(name)) > 0),
  order_index integer not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- topics — subdivisões de uma matéria
-- ---------------------------------------------------------------------------
create table if not exists public.topics (
  id          uuid primary key default gen_random_uuid(),
  subject_id  uuid not null references public.subjects (id) on delete cascade,
  name        text not null check (length(btrim(name)) > 0),
  order_index integer not null default 0,
  created_at  timestamptz not null default now()
);

-- `on delete cascade`: apagar a matéria apaga os tópicos dela. Sem isso o
-- banco recusaria a exclusão e sobrariam tópicos órfãos.
create index if not exists topics_subject_id_idx
  on public.topics (subject_id, order_index);

-- ---------------------------------------------------------------------------
-- questions — questões de múltipla escolha
-- ---------------------------------------------------------------------------
-- `options` é jsonb com um array de strings: ["Texto A", "Texto B", ...].
-- `correct_index` é a posição (base 0) da alternativa correta nesse array.
-- A LETRA (A, B, C...) é derivada do índice na interface — nunca é gravada.
create table if not exists public.questions (
  id            uuid primary key default gen_random_uuid(),
  topic_id      uuid not null references public.topics (id) on delete cascade,
  statement     text not null check (length(btrim(statement)) > 0),
  options       jsonb not null,
  correct_index smallint not null,
  explanation   text,
  -- nullable de propósito: o seed roda antes de qualquer usuária existir.
  -- `on delete set null` preserva o conteúdo se a conta for removida.
  created_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),

  -- As regras de alternativa moram no banco, não só no formulário.
  -- Assim nenhum caminho (app, SQL manual, importação) consegue gravar
  -- uma questão inválida.
  constraint questions_options_array
    check (jsonb_typeof(options) = 'array'),
  constraint questions_options_between_4_and_8
    check (jsonb_array_length(options) between 4 and 8),
  constraint questions_correct_index_in_range
    check (correct_index >= 0 and correct_index < jsonb_array_length(options))
);

create index if not exists questions_topic_id_idx
  on public.questions (topic_id, created_at desc);

-- ---------------------------------------------------------------------------
-- flashcards
-- ---------------------------------------------------------------------------
create table if not exists public.flashcards (
  id         uuid primary key default gen_random_uuid(),
  topic_id   uuid not null references public.topics (id) on delete cascade,
  front      text not null check (length(btrim(front)) > 0),
  back       text not null check (length(btrim(back)) > 0),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists flashcards_topic_id_idx
  on public.flashcards (topic_id, created_at desc);

-- ---------------------------------------------------------------------------
-- quiz_attempts — uma tentativa = uma rodada de quiz
-- ---------------------------------------------------------------------------
-- `default auth.uid()` preenche o dono automaticamente no insert. O app não
-- precisa mandar user_id, e o RLS ainda confere — ninguém grava em nome de
-- outra pessoa nem esquecendo o campo.
create table if not exists public.quiz_attempts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid()
                    references auth.users (id) on delete cascade,
  subject_id      uuid not null references public.subjects (id) on delete cascade,
  -- null = quiz da matéria inteira, sem filtrar tópico.
  topic_id        uuid references public.topics (id) on delete set null,
  started_at      timestamptz not null default now(),
  -- null enquanto a rodada está em andamento.
  finished_at     timestamptz,
  score           smallint check (score >= 0),
  total_questions smallint not null check (total_questions > 0),

  constraint quiz_attempts_score_within_total
    check (score is null or score <= total_questions)
);

create index if not exists quiz_attempts_user_idx
  on public.quiz_attempts (user_id, started_at desc);

-- ---------------------------------------------------------------------------
-- quiz_attempt_answers — cada alternativa marcada numa tentativa
-- ---------------------------------------------------------------------------
-- Não tem user_id: o dono vem do attempt. É o que permite montar a tela de
-- resultado (quais errou + explicação) sem duplicar informação.
create table if not exists public.quiz_attempt_answers (
  id             uuid primary key default gen_random_uuid(),
  attempt_id     uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id    uuid not null references public.questions (id) on delete cascade,
  selected_index smallint not null check (selected_index >= 0),
  is_correct     boolean not null,
  answered_at    timestamptz not null default now(),

  -- Uma resposta por questão dentro da mesma tentativa.
  constraint quiz_attempt_answers_unique_question
    unique (attempt_id, question_id)
);

create index if not exists quiz_attempt_answers_attempt_idx
  on public.quiz_attempt_answers (attempt_id);

-- ---------------------------------------------------------------------------
-- flashcard_reviews — histórico de "Sei" / "Não sei"
-- ---------------------------------------------------------------------------
-- É um registro histórico, não agenda de revisão: cada toque vira uma linha.
-- Repetição espaçada (SM-2/Anki) está fora do escopo por decisão de produto.
create table if not exists public.flashcard_reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  flashcard_id uuid not null references public.flashcards (id) on delete cascade,
  -- 'dontknow' é âmbar na interface, nunca vermelho. Não saber não é errar.
  marked_as    text not null check (marked_as in ('know', 'dontknow')),
  reviewed_at  timestamptz not null default now()
);

create index if not exists flashcard_reviews_user_idx
  on public.flashcard_reviews (user_id, reviewed_at desc);

create index if not exists flashcard_reviews_card_idx
  on public.flashcard_reviews (flashcard_id);
