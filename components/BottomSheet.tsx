"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { useMotionPreset, useReduzirMovimento } from "@/lib/motion";
import styles from "./BottomSheet.module.css";

/**
 * Painel que sobe de baixo para uma pergunta curta.
 *
 * Sobe de baixo, e não do centro, porque nasce perto do polegar e do teclado:
 * quando o teclado abre, o campo continua logo acima dele, sem a tela pular.
 *
 * O que faz aqui e por quê:
 *  - Esc e toque no fundo escuro fecham. Não é uma decisão irreversível, então
 *    não pode custar caro sair.
 *  - O foco vai para o primeiro campo ao abrir e volta para o botão que abriu
 *    ao fechar — senão, ao fechar, o foco cairia no topo da página.
 *  - `aria-modal` + `role="dialog"` para o leitor de tela tratar como camada.
 */
export function BottomSheet({
  aberto,
  titulo,
  aoFechar,
  children,
}: {
  aberto: boolean;
  titulo: string;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const transicao = useMotionPreset("sheet");
  const reduzir = useReduzirMovimento();
  const painel = useRef<HTMLDivElement | null>(null);
  const focoAnterior = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!aberto) return;

    focoAnterior.current = document.activeElement as HTMLElement | null;

    const primeiro = painel.current?.querySelector<HTMLElement>(
      "input, textarea, button",
    );
    primeiro?.focus();

    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") aoFechar();
    };
    document.addEventListener("keydown", aoTeclar);

    return () => {
      document.removeEventListener("keydown", aoTeclar);
      focoAnterior.current?.focus();
    };
  }, [aberto, aoFechar]);

  return (
    <AnimatePresence>
      {aberto && (
        <>
          <motion.div
            className={styles.fundo}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transicao}
            onClick={aoFechar}
            aria-hidden="true"
          />
          <motion.div
            ref={painel}
            className={styles.painel}
            role="dialog"
            aria-modal="true"
            aria-label={titulo}
            // Em movimento reduzido o painel não desliza: aparece por
            // opacidade, no lugar final.
            initial={{ y: reduzir ? 0 : "100%", opacity: reduzir ? 0 : 1 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: reduzir ? 0 : "100%", opacity: reduzir ? 0 : 1 }}
            transition={transicao}
          >
            <span className={styles.puxador} aria-hidden="true" />
            <h2 className={styles.titulo}>{titulo}</h2>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
