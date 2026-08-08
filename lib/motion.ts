import type { Transition, Variants } from "framer-motion";
import { useReducedMotion } from "framer-motion";

/**
 * Presets de movimento do Tenfer.
 *
 * Os números são os mesmos do tokens.css (--ee-spring-*). O CSS não consegue
 * fazer spring de verdade, então lá eles existem só como documentação e como
 * easings aproximados; quem executa é o Framer Motion, a partir daqui.
 *
 * Spring não tem duração: ele resolve por física (rigidez, amortecimento,
 * massa). É por isso que uma carta pesada e um toque de botão podem ter a
 * mesma "velocidade" e ainda assim parecer coisas diferentes.
 */
export const springs = {
  /** Toque: scale 1 → 0.96. Assenta em ~110ms, sem overshoot. */
  tap: { type: "spring", stiffness: 700, damping: 30, mass: 0.6 },
  /** Seleção de alternativa, chip, toggle. Firme e curto. */
  ui: { type: "spring", stiffness: 420, damping: 34, mass: 1 },
  /** Troca de tela. */
  screen: { type: "spring", stiffness: 300, damping: 32, mass: 1 },
  /** Virada 3D do flashcard. Peso de carta física. */
  flip: { type: "spring", stiffness: 220, damping: 24, mass: 1.1 },
  /** Carta saindo do baralho depois de Sei / Não sei. */
  deck: { type: "spring", stiffness: 340, damping: 30, mass: 0.9 },
  /** Bottom sheet. Sem quique. */
  sheet: { type: "spring", stiffness: 340, damping: 38, mass: 1 },
  /** Revelar acerto/erro, contador do resultado. Overshoot perceptível. */
  pop: { type: "spring", stiffness: 500, damping: 18, mass: 0.8 },
  /** Barra de progresso e timer. Sem overshoot — barra não pode ultrapassar. */
  progress: { type: "spring", stiffness: 180, damping: 30, mass: 1 },
} as const satisfies Record<string, Transition>;

export type SpringName = keyof typeof springs;

/**
 * Equivalentes para `prefers-reduced-motion`.
 *
 * A regra do design system é: spring vira fade curto, nunca corte seco.
 * As durações são as do bloco reduced-motion do tokens.css, em segundos
 * (o Framer Motion usa segundos; o CSS usa milissegundos).
 */
const reduzidos = {
  tap: { duration: 0.001 },
  ui: { duration: 0.08, ease: "easeOut" },
  screen: { duration: 0.12, ease: "easeOut" },
  flip: { duration: 0.14, ease: "easeInOut" },
  deck: { duration: 0.12, ease: "easeOut" },
  sheet: { duration: 0.12, ease: "easeOut" },
  pop: { duration: 0.08, ease: "easeOut" },
  progress: { duration: 0.12, ease: "easeOut" },
} as const satisfies Record<SpringName, Transition>;

/**
 * Devolve o preset certo para a preferência atual do sistema.
 *
 * `useReducedMotion` observa a media query em tempo real: se ela mudar nas
 * configurações do aparelho, o componente re-renderiza sozinho.
 */
export function useMotionPreset(nome: SpringName): Transition {
  const reduzir = useReducedMotion();
  return reduzir ? reduzidos[nome] : springs[nome];
}

/** Entrada/saída de tela: desliza 24px e some. */
export const variantesDeTela: Variants = {
  inicial: { opacity: 0, x: 24 },
  visivel: { opacity: 1, x: 0 },
  saindo: { opacity: 0, x: -12 },
};

/** Mesma coisa sem deslocamento, para reduced-motion. */
export const variantesDeTelaReduzidas: Variants = {
  inicial: { opacity: 0 },
  visivel: { opacity: 1 },
  saindo: { opacity: 0 },
};

export function useVariantesDeTela(): Variants {
  const reduzir = useReducedMotion();
  return reduzir ? variantesDeTelaReduzidas : variantesDeTela;
}

/**
 * Atraso em cascata para listas: item 0 entra na hora, item 1 em 45ms, etc.
 * Limitado a 8 itens — depois disso a espera do último incomoda mais do que
 * a cascata agrada. Em reduced-motion, tudo entra junto.
 */
export function atrasoEmCascata(indice: number, reduzir: boolean | null): number {
  if (reduzir) return 0;
  return Math.min(indice, 8) * 0.045;
}
