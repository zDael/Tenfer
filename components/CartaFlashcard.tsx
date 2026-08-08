"use client";

import { motion } from "framer-motion";
import { useMotionPreset, useReduzirMovimento } from "@/lib/motion";
import styles from "./CartaFlashcard.module.css";

/**
 * A carta e a virada 3D. É a peça central do app.
 *
 * Como a virada funciona, e por que cada parte precisa existir:
 *
 *  1. `perspective: 1400px` no contêiner de fora. Sem isso a rotação é uma
 *     transformação plana: a carta achata e "espicha" em vez de girar. 1400px
 *     é longe o bastante para o giro parecer natural numa tela de 375px.
 *  2. `transform-style: preserve-3d` no elemento que gira. É o que mantém as
 *     duas faces em espaço 3D; sem ele o navegador achata os filhos e a face
 *     de trás nunca some.
 *  3. `backface-visibility: hidden` nas DUAS faces. É o que faz cada uma
 *     desaparecer quando está de costas.
 *  4. O verso nasce em `rotateY(180deg)`. Já começa de costas, então quando o
 *     conjunto gira 180° ele chega em 0° — de frente e na leitura correta.
 *     Sem isso o verso apareceria espelhado.
 *
 * Isto NÃO é crossfade. As duas faces existem no mesmo instante, em ângulos
 * diferentes do mesmo objeto. A única exceção é `prefers-reduced-motion`:
 * quem pediu menos movimento não deve receber um giro de 180°, então ali a
 * virada vira crossfade de verdade — e nunca corte seco.
 */
export function CartaFlashcard({
  frente,
  verso,
  virada,
  onVirar,
  desabilitada = false,
}: {
  frente: string;
  verso: string;
  virada: boolean;
  onVirar: () => void;
  desabilitada?: boolean;
}) {
  const reduzir = useReduzirMovimento();
  const transicao = useMotionPreset("flip");

  const conteudoFrente = (
    <>
      <span className={styles.etiqueta}>Frente</span>
      <p className={styles.textoFrente}>{frente}</p>
      <span className={styles.dica}>Toque para ver o verso</span>
    </>
  );

  const conteudoVerso = (
    <>
      <span className={styles.etiquetaVerso}>Verso</span>
      <p className={styles.textoVerso}>{verso}</p>
    </>
  );

  return (
    <button
      type="button"
      className={styles.cena}
      onClick={onVirar}
      disabled={desabilitada}
      aria-live="polite"
      aria-label={
        virada
          ? `Verso: ${verso}. Toque para voltar à frente.`
          : `Frente: ${frente}. Toque para ver o verso.`
      }
    >
      <motion.div
        className={styles.giro}
        // Em reduced-motion nada gira: o objeto fica parado e as faces trocam
        // por opacidade logo abaixo.
        animate={reduzir ? undefined : { rotateY: virada ? 180 : 0 }}
        transition={transicao}
      >
        <motion.div
          className={`${styles.face} ${styles.frente}`}
          animate={reduzir ? { opacity: virada ? 0 : 1 } : undefined}
          transition={transicao}
          // Fora da tela de leitura quando está de costas: sem isto o leitor
          // de tela leria frente e verso juntos.
          aria-hidden={virada}
        >
          {conteudoFrente}
        </motion.div>

        <motion.div
          className={`${styles.face} ${styles.verso}`}
          animate={reduzir ? { opacity: virada ? 1 : 0 } : undefined}
          transition={transicao}
          aria-hidden={!virada}
        >
          {conteudoVerso}
        </motion.div>
      </motion.div>
    </button>
  );
}
