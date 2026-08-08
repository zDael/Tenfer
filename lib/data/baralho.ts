"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSession } from "@/components/SessionProvider";
import type { Database } from "@/lib/supabase/database.types";

type Supabase = SupabaseClient<Database>;

export type Carta = {
  id: string;
  frente: string;
  verso: string;
};

export type Baralho = {
  materiaId: string;
  materiaNome: string;
  cartas: Carta[];
};

/**
 * Busca todas as cartas de uma matéria, na ordem do material.
 *
 * Sem embaralhar de propósito: a ordem em que ela cadastrou é a ordem em que
 * o assunto foi ensinado, e cartas vizinhas costumam se explicar. Embaralhar
 * é uma decisão de produto que ninguém tomou.
 */
export async function buscarBaralho(
  supabase: Supabase,
  materiaId: string,
): Promise<Baralho | null> {
  const { data, error } = await supabase
    .from("subjects")
    .select(
      "id, name, topics ( id, order_index, flashcards ( id, front, back, created_at ) )",
    )
    .eq("id", materiaId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const cartas = data.topics
    .slice()
    .sort((a, b) => a.order_index - b.order_index)
    .flatMap((topico) =>
      topico.flashcards
        .slice()
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .map((carta) => ({
          id: carta.id,
          frente: carta.front,
          verso: carta.back,
        })),
    );

  return { materiaId: data.id, materiaNome: data.name, cartas };
}

/**
 * Grava um "Sei" / "Não sei".
 *
 * É histórico, não agenda: cada toque vira uma linha nova, e nada aqui decide
 * quando a carta volta a aparecer. Repetição espaçada está fora do escopo.
 *
 * Mandamos `user_id` explícito mesmo existindo `default auth.uid()` na coluna.
 * O default provavelmente funcionaria, mas se não funcionasse a falha seria
 * uma violação de NOT NULL no meio do estudo dela. O RLS confere o valor de
 * qualquer jeito, então mandar não abre brecha nenhuma.
 */
export async function registrarRevisao(
  supabase: Supabase,
  userId: string,
  flashcardId: string,
  marcado: "know" | "dontknow",
): Promise<void> {
  const { error } = await supabase.from("flashcard_reviews").insert({
    user_id: userId,
    flashcard_id: flashcardId,
    marked_as: marcado,
  });

  if (error) throw error;
}

export function useBaralho(materiaId: string) {
  const { supabase, session } = useSession();
  const [estado, setEstado] = useState<{
    dados: Baralho | null;
    carregando: boolean;
    erro: string | null;
  }>({ dados: null, carregando: true, erro: null });

  useEffect(() => {
    if (!session) return;
    let ativo = true;

    buscarBaralho(supabase, materiaId)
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
