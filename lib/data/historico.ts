"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSession } from "@/components/SessionProvider";
import type { Database } from "@/lib/supabase/database.types";

type Supabase = SupabaseClient<Database>;

export type Tentativa = {
  id: string;
  quando: Date;
  materia: string;
  topico: string | null;
  acertos: number | null;
  total: number;
  concluida: boolean;
};

/**
 * As tentativas desta usuária, da mais recente para a mais antiga.
 *
 * Não filtramos por user_id: o RLS de quiz_attempts já faz isso no banco.
 * Escrever o filtro aqui daria a impressão errada de que ele é o que protege.
 *
 * `subjects (name)` e `topics (name)` são embeds pela chave estrangeira —
 * mesma ideia da tela de matérias, resolvendo o nome sem uma segunda consulta.
 */
export async function buscarHistorico(supabase: Supabase): Promise<Tentativa[]> {
  const { data, error } = await supabase
    .from("quiz_attempts")
    .select(
      "id, started_at, finished_at, score, total_questions, subjects ( name ), topics ( name )",
    )
    .order("started_at", { ascending: false });

  if (error) throw error;

  return data.map((linha) => ({
    id: linha.id,
    quando: new Date(linha.started_at),
    materia: linha.subjects?.name ?? "Matéria removida",
    topico: linha.topics?.name ?? null,
    acertos: linha.score,
    total: linha.total_questions,
    concluida: linha.finished_at !== null,
  }));
}

/** "Hoje", "Ontem" ou "12 de março de 2026". */
export function rotuloDeData(data: Date): string {
  const hoje = new Date();
  const soData = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

  const diferencaEmDias = Math.round(
    (soData(hoje) - soData(data)) / 86_400_000,
  );

  if (diferencaEmDias === 0) return "Hoje";
  if (diferencaEmDias === 1) return "Ontem";

  return data.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    // O ano só aparece quando não é o atual — em 2026 ninguém precisa ler
    // "de 2026" em cada linha.
    year: data.getFullYear() === hoje.getFullYear() ? undefined : "numeric",
  });
}

/** "21:42" — a hora fica na coluna da direita, junto da nota. */
export function rotuloDeHora(data: Date): string {
  return data.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function useHistorico() {
  const { supabase, session } = useSession();
  const [estado, setEstado] = useState<{
    dados: Tentativa[] | null;
    carregando: boolean;
    erro: string | null;
  }>({ dados: null, carregando: true, erro: null });

  useEffect(() => {
    if (!session) return;
    let ativo = true;

    buscarHistorico(supabase)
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
