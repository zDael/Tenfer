/**
 * Alternativas são sempre identificadas por LETRA — A, B, C, D, E, F, G, H.
 * Nunca por número, em nenhum ponto da lista, nem no quiz, nem no cadastro,
 * nem na tela de resultado.
 *
 * O banco garante entre 4 e 8 alternativas por questão (constraint
 * questions_options_between_4_and_8), então o índice sempre cabe aqui.
 */
export const LETRAS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;

export const MIN_ALTERNATIVAS = 4;
export const MAX_ALTERNATIVAS = LETRAS.length;

export function letraDaAlternativa(indice: number): string {
  return LETRAS[indice] ?? "?";
}

/**
 * As opções vêm do banco como `jsonb`, que no TypeScript chega como `Json` —
 * pode ser qualquer coisa. Esta função é a fronteira: depois dela o resto do
 * app trabalha com `string[]` e não precisa desconfiar.
 */
export function lerAlternativas(bruto: unknown): string[] {
  if (!Array.isArray(bruto)) return [];
  return bruto.map((item) => (typeof item === "string" ? item : String(item)));
}
