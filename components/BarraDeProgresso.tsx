"use client";

import { motion } from "framer-motion";
import { useMotionPreset } from "@/lib/motion";
import styles from "./BarraDeProgresso.module.css";

/**
 * Barra de progresso. Usa o preset `progress`, que é o único sem overshoot:
 * uma barra que passa de 100% e volta parece defeito, não movimento.
 *
 * `aria-hidden` porque o número em porcentagem já aparece como texto do lado —
 * o leitor de tela leria a mesma informação duas vezes.
 */
export function BarraDeProgresso({
  pct,
  altura = 6,
}: {
  pct: number;
  altura?: number;
}) {
  const transicao = useMotionPreset("progress");

  return (
    <div className={styles.trilha} style={{ height: altura }} aria-hidden="true">
      <motion.div
        className={styles.preenchimento}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        transition={transicao}
      />
    </div>
  );
}
