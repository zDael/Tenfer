"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { useMotionPreset, useVariantesDeTela } from "@/lib/motion";

/**
 * Envelope de tela: entra deslizando 24px da direita com fade.
 *
 * Existe para que nenhuma troca de tela seja corte seco — a regra do design
 * system. Em `prefers-reduced-motion` o deslocamento some e sobra só o fade,
 * o que a `useVariantesDeTela` resolve sozinha.
 */
export function Tela({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const variantes = useVariantesDeTela();
  const transicao = useMotionPreset("screen");

  return (
    <motion.main
      className={className}
      variants={variantes}
      initial="inicial"
      animate="visivel"
      exit="saindo"
      transition={transicao}
    >
      {children}
    </motion.main>
  );
}
