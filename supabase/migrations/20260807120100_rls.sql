-- ===========================================================================
-- Tenfer — 02. Row Level Security
-- ===========================================================================
-- RLS é a segurança de verdade deste app. A chave anon fica visível no
-- navegador, então qualquer pessoa pode chamar a API do Supabase. O que
-- decide quem lê e escreve o quê são as políticas abaixo, aplicadas pelo
-- próprio Postgres a cada query.
--
-- Duas armadilhas evitadas aqui:
--  1. `enable row level security` é obrigatório. Política sem ele não faz
--     nada. Tabela sem RLS no schema public fica aberta para qualquer um
--     com a chave anon.
--  2. `(select auth.uid())` em vez de `auth.uid()` puro: o Postgres avalia
--     uma vez por query em vez de uma vez por linha.
--
-- `to authenticated` restringe as políticas a quem tem sessão. O papel
-- `anon` (sem login) não é citado em nenhuma política, então não lê nada.
-- ===========================================================================

alter table public.subjects             enable row level security;
alter table public.topics               enable row level security;
alter table public.questions            enable row level security;
alter table public.flashcards           enable row level security;
alter table public.quiz_attempts        enable row level security;
alter table public.quiz_attempt_answers enable row level security;
alter table public.flashcard_reviews    enable row level security;

-- ---------------------------------------------------------------------------
-- Conteúdo compartilhado: subjects, topics, questions, flashcards
-- ---------------------------------------------------------------------------
-- O app tem uma usuária real, e ela cadastra o próprio material. Então quem
-- está autenticada lê e escreve tudo. `using` filtra o que ela pode ver ou
-- alterar; `with check` valida a linha resultante de insert/update.
--
-- Se um dia entrar uma segunda conta e o conteúdo tiver que ser privado,
-- é aqui que muda: trocar `true` por `created_by = (select auth.uid())`.

drop policy if exists "subjects: acesso autenticado" on public.subjects;
create policy "subjects: acesso autenticado"
  on public.subjects for all to authenticated
  using (true) with check (true);

drop policy if exists "topics: acesso autenticado" on public.topics;
create policy "topics: acesso autenticado"
  on public.topics for all to authenticated
  using (true) with check (true);

drop policy if exists "questions: acesso autenticado" on public.questions;
create policy "questions: acesso autenticado"
  on public.questions for all to authenticated
  using (true) with check (true);

drop policy if exists "flashcards: acesso autenticado" on public.flashcards;
create policy "flashcards: acesso autenticado"
  on public.flashcards for all to authenticated
  using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Progresso pessoal: quiz_attempts, flashcard_reviews
-- ---------------------------------------------------------------------------
-- Só o dono enxerga. `with check` impede gravar uma linha em nome de outra
-- pessoa, mesmo que o app mande um user_id diferente de propósito.

drop policy if exists "quiz_attempts: só o dono" on public.quiz_attempts;
create policy "quiz_attempts: só o dono"
  on public.quiz_attempts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "flashcard_reviews: só o dono" on public.flashcard_reviews;
create policy "flashcard_reviews: só o dono"
  on public.flashcard_reviews for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- quiz_attempt_answers — a única política indireta
-- ---------------------------------------------------------------------------
-- Esta tabela não tem user_id. O dono é descoberto seguindo attempt_id até
-- quiz_attempts. O `exists` faz esse salto.
--
-- Detalhe importante: a subconsulta abaixo também passa pelo RLS de
-- quiz_attempts, então a checagem é dupla — mesmo que alguém adivinhasse o
-- uuid de uma tentativa alheia, o `exists` não acharia a linha.
--
-- Escrever `using (true)` aqui deixaria o histórico de respostas de todo
-- mundo legível para qualquer conta autenticada.

drop policy if exists "quiz_attempt_answers: dono da tentativa"
  on public.quiz_attempt_answers;
create policy "quiz_attempt_answers: dono da tentativa"
  on public.quiz_attempt_answers for all to authenticated
  using (
    exists (
      select 1 from public.quiz_attempts a
      where a.id = quiz_attempt_answers.attempt_id
        and a.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.quiz_attempts a
      where a.id = quiz_attempt_answers.attempt_id
        and a.user_id = (select auth.uid())
    )
  );
