"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSession } from "@/components/SessionProvider";
import type { Database } from "@/lib/supabase/database.types";
import { calcularProgresso, type Progresso } from "@/lib/progresso";

type Supabase = SupabaseClient<Database>;

export type MateriaResumo = {
  id: string;
  nome: string;
  topicos: number;
  cartas: number;
  questoes: number;
  progresso: Progresso;
};

export type TopicoResumo = {
  id: string;
  nome: string;
  cartas: number;
  questoes: number;
  itens: number;
  vistos: number;
};

export type MateriaDetalhe = {
  id: string;
  nome: string;
  cartas: number;
  questoes: number;
  progresso: Progresso;
  topicos: TopicoResumo[];
};

/**
 * Quais itens ESTA usuária já viu.
 *
 * As duas tabelas são protegidas por RLS, então não precisamos filtrar por
 * user_id no código: o Postgres já devolve só o que é dela. `quiz_attempt_answers`
 * nem tem coluna de dono — a política chega no dono passando por quiz_attempts.
 *
 * Set porque a mesma carta pode ter dezenas de revisões e aqui só interessa
 * "apareceu pelo menos uma vez".
 */
async function buscarItensVistos(supabase: Supabase) {
  const [revisoes, respostas] = await Promise.all([
    supabase.from("flashcard_reviews").select("flashcard_id"),
    supabase.from("quiz_attempt_answers").select("question_id"),
  ]);

  if (revisoes.error) throw revisoes.error;
  if (respostas.error) throw respostas.error;

  return {
    cartasVistas: new Set(revisoes.data.map((r) => r.flashcard_id)),
    questoesVistas: new Set(respostas.data.map((r) => r.question_id)),
  };
}

/**
 * Uma consulta só para a árvore inteira matéria → tópicos → cartas/questões.
 *
 * Essa sintaxe aninhada é do PostgREST, a API que o Supabase põe na frente do
 * Postgres. Como existe chave estrangeira entre as tabelas, dá para pedir os
 * filhos junto e vem tudo encaixado, sem N+1 e sem escrever JOIN.
 *
 * Pedimos só `id` dos filhos porque aqui eles servem para contar, não para ler.
 */
export async function buscarMaterias(supabase: Supabase): Promise<MateriaResumo[]> {
  const [arvore, vistos] = await Promise.all([
    supabase
      .from("subjects")
      .select("id, name, order_index, topics ( id, flashcards ( id ), questions ( id ) )")
      .order("order_index"),
    buscarItensVistos(supabase),
  ]);

  if (arvore.error) throw arvore.error;

  return arvore.data.map((materia) => {
    let cartas = 0;
    let questoes = 0;
    let vistosNaMateria = 0;

    for (const topico of materia.topics) {
      cartas += topico.flashcards.length;
      questoes += topico.questions.length;
      for (const carta of topico.flashcards) {
        if (vistos.cartasVistas.has(carta.id)) vistosNaMateria++;
      }
      for (const questao of topico.questions) {
        if (vistos.questoesVistas.has(questao.id)) vistosNaMateria++;
      }
    }

    return {
      id: materia.id,
      nome: materia.name,
      topicos: materia.topics.length,
      cartas,
      questoes,
      progresso: calcularProgresso(vistosNaMateria, cartas + questoes),
    };
  });
}

export async function buscarMateria(
  supabase: Supabase,
  materiaId: string,
): Promise<MateriaDetalhe | null> {
  const [consulta, vistos] = await Promise.all([
    supabase
      .from("subjects")
      .select("id, name, topics ( id, name, order_index, flashcards ( id ), questions ( id ) )")
      .eq("id", materiaId)
      // maybeSingle: devolve null em vez de erro quando não acha. Acontece de
      // verdade se ela abrir um link antigo de matéria já apagada.
      .maybeSingle(),
    buscarItensVistos(supabase),
  ]);

  if (consulta.error) throw consulta.error;
  if (!consulta.data) return null;

  const topicos: TopicoResumo[] = consulta.data.topics
    .slice()
    .sort((a, b) => a.order_index - b.order_index)
    .map((topico) => {
      const cartasVistas = topico.flashcards.filter((c) =>
        vistos.cartasVistas.has(c.id),
      ).length;
      const questoesVistas = topico.questions.filter((q) =>
        vistos.questoesVistas.has(q.id),
      ).length;

      return {
        id: topico.id,
        nome: topico.name,
        cartas: topico.flashcards.length,
        questoes: topico.questions.length,
        itens: topico.flashcards.length + topico.questions.length,
        vistos: cartasVistas + questoesVistas,
      };
    });

  const cartas = topicos.reduce((soma, t) => soma + t.cartas, 0);
  const questoes = topicos.reduce((soma, t) => soma + t.questoes, 0);
  const vistosTotal = topicos.reduce((soma, t) => soma + t.vistos, 0);

  return {
    id: consulta.data.id,
    nome: consulta.data.name,
    cartas,
    questoes,
    progresso: calcularProgresso(vistosTotal, cartas + questoes),
    topicos,
  };
}

export async function renomearMateria(
  supabase: Supabase,
  materiaId: string,
  novoNome: string,
): Promise<void> {
  const { error } = await supabase
    .from("subjects")
    .update({ name: novoNome.trim() })
    .eq("id", materiaId);

  if (error) throw error;
}

/**
 * Apaga a matéria.
 *
 * O `on delete cascade` do schema faz o resto sozinho: tópicos, flashcards,
 * questões, e qualquer quiz_attempt/flashcard_review ligado a eles somem
 * junto — de QUALQUER conta, não só da dela. Como o conteúdo é
 * compartilhado entre contas autenticadas mas o progresso é privado por
 * RLS, quem chama esta função não consegue nem enxergar o progresso alheio
 * que está prestes a apagar. Por isso o aviso na tela precisa ser genérico
 * ("de qualquer conta"), em vez de tentar contar um número que o banco não
 * deixa ela ver.
 */
export async function excluirMateria(
  supabase: Supabase,
  materiaId: string,
): Promise<void> {
  const { error } = await supabase.from("subjects").delete().eq("id", materiaId);
  if (error) throw error;
}

type Estado<T> = { dados: T | null; carregando: boolean; erro: string | null };

const INICIAL = { dados: null, carregando: true, erro: null };

export function useMaterias() {
  const { supabase, session } = useSession();
  const [estado, setEstado] = useState<Estado<MateriaResumo[]>>(INICIAL);

  useEffect(() => {
    if (!session) return;
    // `ativo` evita atualizar estado de um componente já desmontado — acontece
    // se ela abrir a lista e sair antes da resposta chegar.
    let ativo = true;

    buscarMaterias(supabase)
      .then((dados) => {
        if (ativo) setEstado({ dados, carregando: false, erro: null });
      })
      .catch((e: Error) => {
        if (ativo) setEstado({ dados: null, carregando: false, erro: e.message });
      });

    return () => {
      ativo = false;
    };
  }, [supabase, session]);

  return estado;
}

export function useMateria(materiaId: string) {
  const { supabase, session } = useSession();
  const [estado, setEstado] = useState<Estado<MateriaDetalhe>>(INICIAL);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!session) return;
    let ativo = true;

    buscarMateria(supabase, materiaId)
      .then((dados) => {
        if (ativo) setEstado({ dados, carregando: false, erro: null });
      })
      .catch((e: Error) => {
        if (ativo) setEstado({ dados: null, carregando: false, erro: e.message });
      });

    return () => {
      ativo = false;
    };
  }, [supabase, session, materiaId, versao]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  return { ...estado, recarregar };
}
