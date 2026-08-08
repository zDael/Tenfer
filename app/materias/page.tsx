"use client";

import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/AuthGuard";
import { useSession } from "@/components/SessionProvider";
import { useTheme } from "@/components/ThemeProvider";
import styles from "./materias.module.css";

/**
 * PROVISÓRIO — etapa 3.
 * Só existe para provar que a rota está protegida e que a sessão sobrevive
 * ao F5. A lista de matérias de verdade (tela 2) vem na próxima etapa.
 */
export default function MateriasPage() {
  return (
    <AuthGuard>
      <ConteudoMaterias />
    </AuthGuard>
  );
}

function ConteudoMaterias() {
  const { supabase, session } = useSession();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();

  async function sair() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <main className={styles.tela}>
      <header className={styles.cabecalho}>
        <div>
          <span className={styles.eyebrow}>Sessão ativa</span>
          <h1 className={styles.titulo}>Matérias</h1>
        </div>
        <button
          type="button"
          className={styles.iconeBotao}
          onClick={toggleTheme}
          aria-label={
            theme === "dark" ? "Mudar para tema claro" : "Mudar para tema escuro"
          }
        >
          {theme === "dark" ? "☀" : "☾"}
        </button>
      </header>

      <p className={styles.texto}>
        Você está logada como <strong>{session?.user.email}</strong>.
      </p>
      <p className={styles.texto}>
        Esta tela é um marcador da etapa 3. A lista de matérias com progresso
        entra na etapa 4.
      </p>

      <button type="button" className={styles.sair} onClick={sair}>
        Sair
      </button>
    </main>
  );
}
