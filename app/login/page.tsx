"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/SessionProvider";
import styles from "./login.module.css";

/**
 * Traduz o erro do Supabase (inglês, técnico) para uma frase útil.
 * Não expomos "usuário não existe" separado de "senha errada": além de
 * ser vazamento de informação, não ajuda em nada quem está entrando.
 */
function mensagemDeErro(codigo: string | undefined, texto: string) {
  if (codigo === "invalid_credentials" || /invalid login/i.test(texto)) {
    return "E-mail ou senha não conferem.";
  }
  if (codigo === "email_not_confirmed") {
    return "Esse e-mail ainda não foi confirmado.";
  }
  if (codigo === "over_request_rate_limit") {
    return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
  }
  if (/fetch|network/i.test(texto)) {
    return "Sem conexão com o servidor. Verifique a internet.";
  }
  return "Não deu para entrar agora. Tente de novo em instantes.";
}

export default function LoginPage() {
  const { supabase, session, loading } = useSession();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Único lugar que decide "tem sessão -> vai para /materias".
  //
  // Cobre os dois casos: quem já estava logada e voltou pelo histórico, e
  // quem acabou de entrar. Navegar aqui, e não dentro do `entrar()`, evita
  // uma corrida: o `signInWithPassword` resolve antes de o
  // `onAuthStateChange` atualizar o estado, então um `router.replace` logo
  // após o login chegaria em /materias com `session` ainda null — o
  // AuthGuard mandaria de volta para cá e a tela piscaria entre as duas.
  useEffect(() => {
    if (!loading && session) {
      router.replace("/materias");
    }
  }, [loading, session, router]);

  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    setEnviando(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });

    if (error) {
      setErro(mensagemDeErro(error.code, error.message));
      setEnviando(false);
      return;
    }

    // Deu certo: nada de navegar aqui. O SessionProvider recebe a sessão pelo
    // onAuthStateChange e o efeito acima leva para /materias. `enviando` fica
    // true de propósito, para o botão seguir em "Entrando…" até a troca de tela.
  }

  return (
    <main className={styles.tela}>
      <div className={styles.topo}>
        <div className={styles.marca} aria-hidden="true">
          T
        </div>
        <h1 className={styles.titulo}>Tenfer</h1>
        <p className={styles.subtitulo}>Entre para continuar de onde parou.</p>
      </div>

      <form className={styles.form} onSubmit={entrar} noValidate>
        <div className={styles.campo}>
          <label className={styles.rotulo} htmlFor="email">
            E-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            className={styles.input}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={enviando}
          />
        </div>

        <div className={styles.campo}>
          <label className={styles.rotulo} htmlFor="senha">
            Senha
          </label>
          <input
            id="senha"
            name="senha"
            type="password"
            autoComplete="current-password"
            required
            className={styles.input}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            disabled={enviando}
          />
        </div>

        {/* aria-live: o leitor de tela anuncia o erro sem precisar de foco. */}
        <p className={styles.erro} role="alert" aria-live="polite">
          {erro}
        </p>

        <button
          type="submit"
          className={styles.botao}
          disabled={enviando || email.length === 0 || senha.length === 0}
        >
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}
