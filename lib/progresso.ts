/**
 * O que "progresso" significa neste app.
 *
 * Progresso é COBERTURA, não acerto: a fração do material que ela já
 * encontrou pelo menos uma vez. Uma carta conta como vista no primeiro
 * "Sei" ou "Não sei"; uma questão conta como vista na primeira vez que foi
 * respondida, certo ou errado.
 *
 * Por que não percentual de acerto: o app inteiro é construído para não
 * punir quem está aprendendo — "não sei" é âmbar e não vermelho, a tela de
 * resultado existe pela revisão e não pelo placar. Uma barra que CAI quando
 * ela erra contradiz isso. Cobertura só sobe, e sobe por aparecer.
 *
 * Consequência esperada: no primeiro uso tudo marca 0%. Está certo.
 */

export type Progresso = {
  /** Itens distintos já vistos. */
  vistos: number;
  /** Itens existentes (cartas + questões). */
  total: number;
  /** 0 a 100, arredondado. */
  pct: number;
};

export function calcularProgresso(vistos: number, total: number): Progresso {
  if (total <= 0) {
    return { vistos: 0, total: 0, pct: 0 };
  }
  // Math.min protege contra um caso real: se uma carta for apagada depois de
  // revisada, sobra uma revisão sem carta e a conta passaria de 100%.
  const seguros = Math.min(vistos, total);
  return { vistos: seguros, total, pct: Math.round((seguros / total) * 100) };
}

/** "3 tópicos · 12 cartas · 5 questões", pulando o que for zero. */
export function resumirConteudo(
  topicos: number,
  cartas: number,
  questoes: number,
): string {
  const partes: string[] = [];
  if (topicos > 0) partes.push(`${topicos} ${topicos === 1 ? "tópico" : "tópicos"}`);
  if (cartas > 0) partes.push(`${cartas} ${cartas === 1 ? "carta" : "cartas"}`);
  if (questoes > 0) partes.push(`${questoes} ${questoes === 1 ? "questão" : "questões"}`);
  if (partes.length === 0) return "Sem conteúdo ainda";
  return partes.join(" · ");
}
