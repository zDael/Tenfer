"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSession } from "@/components/SessionProvider";
import type { Database } from "@/lib/supabase/database.types";

type Supabase = SupabaseClient<Database>;

export type TopicoOpcao = { id: string; nome: string };
export type MateriaOpcao = {
  id: string;
  nome: string;
  topicos: TopicoOpcao[];
};

/** Matérias com seus tópicos, para os dois seletores da tela de cadastro. */
export async function buscarOpcoes(supabase: Supabase): Promise<MateriaOpcao[]> {
  const { data, error } = await supabase
    .from("subjects")
    .select("id, name, order_index, topics ( id, name, order_index )")
    .order("order_index");

  if (error) throw error;

  return data.map((materia) => ({
    id: materia.id,
    nome: materia.name,
    topicos: materia.topics
      .slice()
      .sort((a, b) => a.order_index - b.order_index)
      .map((t) => ({ id: t.id, nome: t.name })),
  }));
}

/**
 * Cria uma matéria e devolve o id, para a tela já selecioná-la.
 *
 * `order_index` recebe o próximo número da sequência: as matérias aparecem na
 * ordem em que foram criadas, e não em ordem alfabética, porque a ordem do
 * curso não é alfabética.
 */
export async function criarMateria(
  supabase: Supabase,
  nome: string,
): Promise<string> {
  const { data: ultima } = await supabase
    .from("subjects")
    .select("order_index")
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("subjects")
    .insert({ name: nome.trim(), order_index: (ultima?.order_index ?? 0) + 1 })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

export async function criarTopico(
  supabase: Supabase,
  materiaId: string,
  nome: string,
): Promise<string> {
  const { data: ultimo } = await supabase
    .from("topics")
    .select("order_index")
    .eq("subject_id", materiaId)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("topics")
    .insert({
      subject_id: materiaId,
      name: nome.trim(),
      order_index: (ultimo?.order_index ?? 0) + 1,
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

export async function salvarFlashcard(
  supabase: Supabase,
  userId: string,
  topicoId: string,
  frente: string,
  verso: string,
): Promise<void> {
  const { error } = await supabase.from("flashcards").insert({
    topic_id: topicoId,
    front: frente.trim(),
    back: verso.trim(),
    created_by: userId,
  });

  if (error) throw error;
}

export async function salvarQuestao(
  supabase: Supabase,
  userId: string,
  topicoId: string,
  enunciado: string,
  alternativas: string[],
  correta: number,
  explicacao: string,
): Promise<void> {
  const { error } = await supabase.from("questions").insert({
    topic_id: topicoId,
    statement: enunciado.trim(),
    // O banco exige um array jsonb com 4 a 8 itens e correct_index dentro da
    // faixa. O formulário já garante isso, mas quem manda a última palavra é
    // a constraint — se algo passar aqui, o insert falha em vez de gravar
    // uma questão impossível de responder.
    options: alternativas.map((a) => a.trim()),
    correct_index: correta,
    explanation: explicacao.trim() || null,
    created_by: userId,
  });

  if (error) throw error;
}

export function useOpcoes() {
  const { supabase, session } = useSession();
  const [estado, setEstado] = useState<{
    dados: MateriaOpcao[] | null;
    carregando: boolean;
    erro: string | null;
  }>({ dados: null, carregando: true, erro: null });

  // Muda de valor para forçar uma nova busca depois de criar matéria ou
  // tópico. É mais simples e menos sujeito a erro do que remendar a lista
  // em memória e torcer para ficar igual ao banco.
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!session) return;
    let ativo = true;

    buscarOpcoes(supabase)
      .then((dados) => {
        if (ativo) setEstado({ dados, carregando: false, erro: null });
      })
      .catch((e: Error) => {
        if (ativo) setEstado({ dados: null, carregando: false, erro: e.message });
      });

    return () => {
      ativo = false;
    };
  }, [supabase, session, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  return { ...estado, recarregar };
}
