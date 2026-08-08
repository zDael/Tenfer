"use client";

import Papa from "papaparse";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { LETRAS, MAX_ALTERNATIVAS, MIN_ALTERNATIVAS } from "@/lib/alternativas";
import { buscarOpcoes, type MateriaOpcao } from "./cadastro";

type Supabase = SupabaseClient<Database>;

/**
 * Por que CSV e não colar texto livre ou IA lendo PDF: CSV é a única das três
 * opções em que ela controla 100% do que vai para o banco. Não há inferência,
 * não há adivinhação de formato — cada célula da planilha vira exatamente um
 * campo. Isso importa porque conteúdo clínico errado é pior que não ter
 * conteúdo, e as outras duas opções abririam espaço para erro invisível
 * (uma vírgula perdida, uma resposta que a IA "leu errado").
 */

export type ErroDeLinha = { linha: number; motivo: string };

export type FlashcardImportado = {
  linha: number;
  materia: string;
  topico: string;
  frente: string;
  verso: string;
};

export type QuestaoImportada = {
  linha: number;
  materia: string;
  topico: string;
  enunciado: string;
  alternativas: string[];
  correta: number;
  explicacao: string | null;
};

export type ResultadoParse<T> = {
  linhas: T[];
  erros: ErroDeLinha[];
  /** Materias e tópicos citados que ainda não existem — só para o resumo. */
  materiasNovas: string[];
  topicosNovos: { materia: string; topico: string }[];
};

const CABECALHO_FLASHCARDS = ["materia", "topico", "frente", "verso"];

const CABECALHO_QUESTOES = [
  "materia",
  "topico",
  "enunciado",
  ...LETRAS.slice(0, MAX_ALTERNATIVAS).map((l) => `alternativa_${l.toLowerCase()}`),
  "correta",
  "explicacao",
];

/** Gera o CSV-modelo com cabeçalho certo e uma linha de exemplo, para baixar. */
export function gerarModeloFlashcardsCsv(): string {
  return Papa.unparse({
    fields: CABECALHO_FLASHCARDS,
    data: [
      [
        "Matéria de exemplo A",
        "Tópico de exemplo 1",
        "Pergunta de exemplo",
        "Resposta de exemplo",
      ],
    ],
  });
}

export function gerarModeloQuestoesCsv(): string {
  const exemplo = [
    "Matéria de exemplo A",
    "Tópico de exemplo 1",
    "Enunciado de exemplo",
    "Alternativa A",
    "Alternativa B",
    "Alternativa C",
    "Alternativa D",
    "",
    "",
    "",
    "",
    "B",
    "Explicação de exemplo (opcional)",
  ];
  return Papa.unparse({ fields: CABECALHO_QUESTOES, data: [exemplo] });
}

function normalizar(texto: string): string {
  return texto.trim().toLowerCase();
}

/**
 * Lê o texto de um CSV de flashcards e valida linha por linha.
 *
 * Nada é inserido aqui — isto só transforma texto em dados verificados, para
 * a tela mostrar um resumo antes de qualquer escrita no banco.
 */
export function parseFlashcardsCsv(textoCsv: string): ResultadoParse<FlashcardImportado> {
  const { data } = Papa.parse<Record<string, string>>(textoCsv, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => normalizar(h),
  });

  const linhas: FlashcardImportado[] = [];
  const erros: ErroDeLinha[] = [];
  const materiasNovas = new Set<string>();
  const topicosNovos = new Map<string, { materia: string; topico: string }>();

  data.forEach((registro, indice) => {
    // +2: +1 porque é base 0, +1 porque a linha 1 do arquivo é o cabeçalho.
    const linha = indice + 2;
    const materia = (registro.materia ?? "").trim();
    const topico = (registro.topico ?? "").trim();
    const frente = (registro.frente ?? "").trim();
    const verso = (registro.verso ?? "").trim();

    if (!materia || !topico || !frente || !verso) {
      erros.push({
        linha,
        motivo: "Faltam campos: materia, topico, frente e verso são todos obrigatórios.",
      });
      return;
    }

    linhas.push({ linha, materia, topico, frente, verso });
    materiasNovas.add(materia);
    topicosNovos.set(`${normalizar(materia)}::${normalizar(topico)}`, { materia, topico });
  });

  return {
    linhas,
    erros,
    materiasNovas: [...materiasNovas],
    topicosNovos: [...topicosNovos.values()],
  };
}

export function parseQuestoesCsv(textoCsv: string): ResultadoParse<QuestaoImportada> {
  const { data } = Papa.parse<Record<string, string>>(textoCsv, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => normalizar(h),
  });

  const linhas: QuestaoImportada[] = [];
  const erros: ErroDeLinha[] = [];
  const materiasNovas = new Set<string>();
  const topicosNovos = new Map<string, { materia: string; topico: string }>();

  data.forEach((registro, indice) => {
    const linha = indice + 2;
    const materia = (registro.materia ?? "").trim();
    const topico = (registro.topico ?? "").trim();
    const enunciado = (registro.enunciado ?? "").trim();
    const explicacaoBruta = (registro.explicacao ?? "").trim();

    if (!materia || !topico || !enunciado) {
      erros.push({
        linha,
        motivo: "Faltam campos: materia, topico e enunciado são obrigatórios.",
      });
      return;
    }

    // As alternativas precisam ser contíguas: A, B, C preenchidas e D vazia
    // é aceito (3 seria inválido, mínimo é 4); mas A, B, vazio, D preenchida
    // não — um buraco no meio quer dizer que a planilha está bagunçada, e é
    // melhor recusar a linha inteira do que adivinhar a ordem certa.
    const alternativas: string[] = [];
    let encontrouVazia = false;
    let bagunçada = false;

    for (const letra of LETRAS.slice(0, MAX_ALTERNATIVAS)) {
      const valor = (registro[`alternativa_${letra.toLowerCase()}`] ?? "").trim();
      if (valor) {
        if (encontrouVazia) bagunçada = true;
        alternativas.push(valor);
      } else {
        encontrouVazia = true;
      }
    }

    if (bagunçada) {
      erros.push({
        linha,
        motivo:
          "As alternativas têm um espaço vazio no meio (ex.: C vazia mas D preenchida). Preencha em sequência, de A em diante.",
      });
      return;
    }

    if (alternativas.length < MIN_ALTERNATIVAS) {
      erros.push({
        linha,
        motivo: `Só ${alternativas.length} alternativa(s) preenchida(s); o mínimo é ${MIN_ALTERNATIVAS} (A a D).`,
      });
      return;
    }

    const correta = (registro.correta ?? "").trim().toUpperCase();
    const indiceCorreta = LETRAS.indexOf(correta as (typeof LETRAS)[number]);

    if (indiceCorreta === -1 || indiceCorreta >= alternativas.length) {
      erros.push({
        linha,
        motivo: `A coluna "correta" precisa ser uma letra de A a ${LETRAS[alternativas.length - 1]} (a quantidade de alternativas preenchidas nesta linha). Veio "${registro.correta ?? ""}".`,
      });
      return;
    }

    linhas.push({
      linha,
      materia,
      topico,
      enunciado,
      alternativas,
      correta: indiceCorreta,
      explicacao: explicacaoBruta || null,
    });
    materiasNovas.add(materia);
    topicosNovos.set(`${normalizar(materia)}::${normalizar(topico)}`, { materia, topico });
  });

  return {
    linhas,
    erros,
    materiasNovas: [...materiasNovas],
    topicosNovos: [...topicosNovos.values()],
  };
}

/**
 * Garante que cada (matéria, tópico) citado no CSV tenha um id — criando o
 * que faltar — e devolve um mapa "materia::topico" (normalizado) -> topic_id,
 * pronto para os inserts em lote.
 *
 * Feito ANTES do lote de flashcards/questões porque topic_id é obrigatório:
 * não dá para inserir a carta sem saber em qual tópico ela cai.
 */
async function resolverTopicIds(
  supabase: Supabase,
  materiasExistentes: MateriaOpcao[],
  pares: { materia: string; topico: string }[],
): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  const materiaIdPorNome = new Map<string, string>();

  for (const m of materiasExistentes) {
    materiaIdPorNome.set(normalizar(m.nome), m.id);
    for (const t of m.topicos) {
      mapa.set(`${normalizar(m.nome)}::${normalizar(t.nome)}`, t.id);
    }
  }

  // Sequencial de propósito, não Promise.all: criar duas matérias com o
  // mesmo nome em paralelo é exatamente o tipo de corrida que criaria
  // duplicata. Em uma importação de algumas dezenas de matérias/tópicos
  // novos, a espera sequencial não é perceptível.
  for (const par of pares) {
    const chave = `${normalizar(par.materia)}::${normalizar(par.topico)}`;
    if (mapa.has(chave)) continue;

    let materiaId = materiaIdPorNome.get(normalizar(par.materia));
    if (!materiaId) {
      const { data: ultima } = await supabase
        .from("subjects")
        .select("order_index")
        .order("order_index", { ascending: false })
        .limit(1)
        .maybeSingle();

      const { data, error } = await supabase
        .from("subjects")
        .insert({ name: par.materia, order_index: (ultima?.order_index ?? 0) + 1 })
        .select("id")
        .single();

      if (error) throw error;
      materiaId = data.id;
      materiaIdPorNome.set(normalizar(par.materia), materiaId);
    }

    const { data: ultimoTopico } = await supabase
      .from("topics")
      .select("order_index")
      .eq("subject_id", materiaId)
      .order("order_index", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data: topico, error: erroTopico } = await supabase
      .from("topics")
      .insert({
        subject_id: materiaId,
        name: par.topico,
        order_index: (ultimoTopico?.order_index ?? 0) + 1,
      })
      .select("id")
      .single();

    if (erroTopico) throw erroTopico;
    mapa.set(chave, topico.id);
  }

  return mapa;
}

export async function importarFlashcards(
  supabase: Supabase,
  userId: string,
  linhas: FlashcardImportado[],
): Promise<{ criados: number }> {
  const materiasExistentes = await buscarOpcoes(supabase);
  const topicIds = await resolverTopicIds(
    supabase,
    materiasExistentes,
    linhas.map((l) => ({ materia: l.materia, topico: l.topico })),
  );

  const registros = linhas.map((l) => ({
    topic_id: topicIds.get(`${normalizar(l.materia)}::${normalizar(l.topico)}`)!,
    front: l.frente,
    back: l.verso,
    created_by: userId,
  }));

  // Um INSERT só com todas as linhas: para uma planilha de duzentas cartas,
  // são 200 objetos numa requisição em vez de 200 requisições — o que
  // importa de verdade numa rede de celular.
  const { error } = await supabase.from("flashcards").insert(registros);
  if (error) throw error;

  return { criados: registros.length };
}

export async function importarQuestoes(
  supabase: Supabase,
  userId: string,
  linhas: QuestaoImportada[],
): Promise<{ criados: number }> {
  const materiasExistentes = await buscarOpcoes(supabase);
  const topicIds = await resolverTopicIds(
    supabase,
    materiasExistentes,
    linhas.map((l) => ({ materia: l.materia, topico: l.topico })),
  );

  const registros = linhas.map((l) => ({
    topic_id: topicIds.get(`${normalizar(l.materia)}::${normalizar(l.topico)}`)!,
    statement: l.enunciado,
    options: l.alternativas,
    correct_index: l.correta,
    explanation: l.explicacao,
    created_by: userId,
  }));

  const { error } = await supabase.from("questions").insert(registros);
  if (error) throw error;

  return { criados: registros.length };
}
