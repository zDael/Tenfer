"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./TabBar.module.css";

const ABAS = [
  { href: "/materias", rotulo: "Matérias" },
  { href: "/adicionar", rotulo: "Adicionar" },
  { href: "/historico", rotulo: "Histórico" },
] as const;

/**
 * Navegação principal, na zona do polegar.
 *
 * Não aparece em flashcard, quiz nem resultado: nessas telas ela está no meio
 * de uma sessão, e sair no toque errado custa o progresso. Ali o único caminho
 * de volta é o ← do cabeçalho, que é deliberado.
 *
 * Fica FORA do <Tela>, e não dentro, para não deslizar junto na troca de tela.
 * Navegação que se move é navegação que erra o alvo.
 */
export function TabBar() {
  const caminho = usePathname();

  return (
    <nav className={styles.barra} aria-label="Navegação principal">
      {ABAS.map((aba) => {
        // "/materias/abc" também acende a aba Matérias.
        const ativa =
          caminho === aba.href || caminho.startsWith(`${aba.href}/`);

        return (
          <Link
            key={aba.href}
            href={aba.href}
            className={styles.aba}
            aria-current={ativa ? "page" : undefined}
          >
            <span
              className={`${styles.marca} ${ativa ? styles.marcaAtiva : ""}`}
              aria-hidden="true"
            />
            <span className={`${styles.rotulo} ${ativa ? styles.rotuloAtivo : ""}`}>
              {aba.rotulo}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
