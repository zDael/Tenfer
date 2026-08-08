"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { useMotionPreset, useReduzirMovimento } from "@/lib/motion";
import styles from "./Toast.module.css";

/**
 * Confirmação que não interrompe.
 *
 * Some sozinho e não tem botão de fechar: é aviso de que algo deu certo, não
 * uma decisão a tomar. Um modal aqui obrigaria ela a confirmar que entendeu
 * que o salvamento funcionou — atrito puro no meio de cadastrar dez cartas.
 *
 * `role="status"` em vez de `alert`: o leitor de tela anuncia sem cortar o
 * que estiver falando.
 */
export function Toast({
  mensagem,
  aoSumir,
  duracaoEmMs = 2600,
}: {
  mensagem: string | null;
  aoSumir: () => void;
  duracaoEmMs?: number;
}) {
  const transicao = useMotionPreset("sheet");
  const reduzir = useReduzirMovimento();

  useEffect(() => {
    if (!mensagem) return;
    const id = setTimeout(aoSumir, duracaoEmMs);
    return () => clearTimeout(id);
  }, [mensagem, aoSumir, duracaoEmMs]);

  return (
    <AnimatePresence>
      {mensagem && (
        <motion.div
          className={styles.toast}
          role="status"
          initial={{ opacity: 0, y: reduzir ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: reduzir ? 0 : 8 }}
          transition={transicao}
        >
          {mensagem}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
