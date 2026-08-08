"use client";

import { useSyncExternalStore } from "react";
import type { Transition, Variants } from "framer-motion";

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
 * "A pessoa pediu menos movimento?"
 *
 * Não usamos o `useReducedMotion` do Framer Motion aqui. A implementação dele
 * é `useState(prefersReducedMotion.current)`: lê o valor UMA vez e nunca mais
 * atualiza (o próprio código traz um TODO admitindo isso). Dois problemas:
 *
 *  1. Mudar a preferência no aparelho não muda nada até recarregar a página.
 *  2. No render do servidor o valor é sempre `false`. Se o primeiro render do
 *     navegador já devolvesse `true`, o HTML hidratado divergiria do HTML do
 *     servidor — e atributo que depende disso fica inconsistente.
 *
 * Aqui começamos em `false` (igual ao servidor, hidratação limpa) e corrigimos
 * no efeito, que só roda no navegador. A partir daí acompanhamos mudanças.
 *
 * Importante: isto decide apenas QUAIS animações o JavaScript dispara. A parte
 * estrutural do 3D (perspective, backface-visibility) fica no CSS, com
 * @media (prefers-reduced-motion: reduce) — o CSS acerta desde o primeiro
 * pixel, sem depender de hidratação.
 */
const CONSULTA_MOVIMENTO = "(prefers-reduced-motion: reduce)";

function assinarMovimento(aoMudar: () => void) {
  const consulta = window.matchMedia(CONSULTA_MOVIMENTO);
  consulta.addEventListener("change", aoMudar);
  return () => consulta.removeEventListener("change", aoMudar);
}

function lerMovimento() {
  return window.matchMedia(CONSULTA_MOVIMENTO).matches;
}

/** No servidor não existe media query. Assumimos movimento normal. */
function lerMovimentoNoServidor() {
  return false;
}

export function useReduzirMovimento(): boolean {
  // `useSyncExternalStore` é feito exatamente para isto: um valor que vive
  // fora do React, que muda por conta própria, e que tem uma resposta
  // diferente no servidor e no navegador. Ele cuida da hidratação sozinho —
  // usa a versão do servidor no primeiro render e corrige em seguida — sem
  // useState nem useEffect.
  return useSyncExternalStore(
    assinarMovimento,
    lerMovimento,
    lerMovimentoNoServidor,
  );
}

/** Devolve o preset certo para a preferência atual do sistema. */
export function useMotionPreset(nome: SpringName): Transition {
  const reduzir = useReduzirMovimento();
  return reduzir ? reduzidos[nome] : springs[nome];
}

/**
 * Entrada padrão de um bloco que aparece: sobe alguns pixels e revela.
 *
 * Em movimento reduzido o deslocamento vira zero e sobra só o fade. É por isso
 * que existe como hook e não como constante: o valor depende da preferência,
 * e espalhar `initial={{ y: 8 }}` pelas telas deixaria pedaços de movimento
 * escapando da regra.
 */
export function useEntrada(deslocamentoY = 8) {
  const reduzir = useReduzirMovimento();
  return {
    initial: { opacity: 0, y: reduzir ? 0 : deslocamentoY },
    animate: { opacity: 1, y: 0 },
  };
}

/** Entrada com estufada: revelar acerto/erro e o contador do resultado. */
export function useEntradaPop(escalaInicial = 0.82) {
  const reduzir = useReduzirMovimento();
  return {
    initial: { opacity: 0, scale: reduzir ? 1 : escalaInicial },
    animate: { opacity: 1, scale: 1 },
  };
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
  const reduzir = useReduzirMovimento();
  return reduzir ? variantesDeTelaReduzidas : variantesDeTela;
}

/**
 * Atraso em cascata para listas: item 0 entra na hora, item 1 em 45ms, etc.
 * Limitado a 8 itens — depois disso a espera do último incomoda mais do que
 * a cascata agrada. Em reduced-motion, tudo entra junto.
 */
export function atrasoEmCascata(indice: number, reduzir: boolean): number {
  if (reduzir) return 0;
  return Math.min(indice, 8) * 0.045;
}
