"use client";

import Link from "next/link";
import { AuthGuard } from "@/components/AuthGuard";
import { Tela } from "@/components/Tela";
import styles from "./EmConstrucao.module.css";

/**
 * Marcador temporário para telas ainda não construídas.
 *
 * Existe para que os botões de Flashcards e Quiz na tela da matéria levem a
 * algum lugar. Um link que dá 404 parece defeito; um que diz o que falta, não.
 * Sai do projeto quando as etapas 5 e 6 entrarem.
 */
export function EmConstrucao({
  titulo,
  etapa,
  voltarPara,
}: {
  titulo: string;
  etapa: string;
  voltarPara: string;
}) {
  return (
    <AuthGuard>
      <Tela className={styles.tela}>
        <Link href={voltarPara} className={styles.voltar} aria-label="Voltar">
          <span aria-hidden="true">←</span>
        </Link>
        <div className={styles.centro}>
          <h1 className={styles.titulo}>{titulo}</h1>
          <p className={styles.texto}>
            Esta tela entra na {etapa}. O resto do app já funciona.
          </p>
        </div>
      </Tela>
    </AuthGuard>
  );
}
