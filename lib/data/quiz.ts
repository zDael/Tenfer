"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSession } from "@/components/SessionProvider";
import type { Database } from "@/lib/supabase/database.types";
import { lerAlternativas } from "@/lib/alternativas";

type Supabase = SupabaseClient<Database>;

export type Questao = {
  id: string;
  enunciado: string;
  alternativas: string[];
  correta: number;
  explicacao: string | null;
};

export type QuizCarregado = {
  materiaId: string;
  materiaNome: string;
  questoes: Questao[];
};

/** Segundos por questão. O timer é do quiz inteiro, não de cada questão. */
export const SEGUNDOS_POR_QUESTAO = 60;
/** Piso para um quiz muito curto não virar corrida. */
const SEGUNDOS_MINIMOS = 120;

export function duracaoDoQuiz(quantidadeDeQuestoes: number): number {
  return Math.max(SEGUNDOS_MINIMOS, quantidadeDeQuestoes * SEGUNDOS_POR_QUESTAO);
}

/**
 * Todas as questões da matéria, na ordem do material — mesma decisão do
 * baralho de flashcards: sem embaralhar e sem cortar, porque a tela anterior
 * promete "N questões" e o quiz precisa entregar exatamente essas N.
 */
export async function buscarQuiz(
  supabase: Supabase,
  materiaId: string,
): Promise<QuizCarregado | null> {
  const { data, error } = await supabase
    .from("subjects")
    .select(
      "id, name, topics ( id, order_index, questions ( id, statement, options, correct_index, explanation, created_at ) )",
    )
    .eq("id", materiaId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const questoes = data.topics
    .slice()
    .sort((a, b) => a.order_index - b.order_index)
    .flatMap((topico) =>
      topico.questions
        .slice()
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((q) => ({
          id: q.id,
          enunciado: q.statement,
          alternativas: lerAlternativas(q.options),
          correta: q.correct_index,
          explicacao: q.explanation,
        })),
    );

  return { materiaId: data.id, materiaNome: data.name, questoes };
}

/**
 * Abre a tentativa ANTES da primeira questão.
 *
 * Poderia gravar tudo no fim, com menos chances de erro, mas aí `started_at`
 * seria mentira e um quiz abandonado no meio sumiria sem deixar rastro. É
 * exatamente para isso que `finished_at` e `score` aceitam null no schema.
 */
export async function abrirTentativa(
  supabase: Supabase,
  userId: string,
  materiaId: string,
  totalDeQuestoes: number,
): Promise<string> {
  const { data, error } = await supabase
    .from("quiz_attempts")
    .insert({
      user_id: userId,
      subject_id: materiaId,
      total_questions: totalDeQuestoes,
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

export async function registrarResposta(
  supabase: Supabase,
  tentativaId: string,
  questaoId: string,
  indiceEscolhido: number,
  acertou: boolean,
): Promise<void> {
  const { error } = await supabase.from("quiz_attempt_answers").insert({
    attempt_id: tentativaId,
    question_id: questaoId,
    selected_index: indiceEscolhido,
    is_correct: acertou,
  });

  if (error) throw error;
}

export async function fecharTentativa(
  supabase: Supabase,
  tentativaId: string,
  acertos: number,
): Promise<void> {
  const { error } = await supabase
    .from("quiz_attempts")
    .update({ finished_at: new Date().toISOString(), score: acertos })
    .eq("id", tentativaId);

  if (error) throw error;
}

export function useQuiz(materiaId: string) {
  const { supabase, session } = useSession();
  const [estado, setEstado] = useState<{
    dados: QuizCarregado | null;
    carregando: boolean;
    erro: string | null;
  }>({ dados: null, carregando: true, erro: null });

  useEffect(() => {
    if (!session) return;
    let ativo = true;

    buscarQuiz(supabase, materiaId)
      .then((dados) => {
        if (ativo) setEstado({ dados, carregando: false, erro: null });
      })
      .catch((e: Error) => {
        if (ativo) setEstado({ dados: null, carregando: false, erro: e.message });
      });

    return () => {
      ativo = false;
    };
  }, [supabase, session, materiaId]);

  return estado;
}
