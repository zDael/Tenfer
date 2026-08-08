"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { AuthGuard } from "@/components/AuthGuard";
import { useSession } from "@/components/SessionProvider";
import { Tela } from "@/components/Tela";
import { TabBar } from "@/components/TabBar";
import { BarraDeProgresso } from "@/components/BarraDeProgresso";
import { ScreenLoader } from "@/components/ScreenLoader";
import { useTheme } from "@/components/ThemeProvider";
import { useMaterias, type MateriaResumo } from "@/lib/data/materias";
import {
  atrasoEmCascata,
  useMotionPreset,
  useReduzirMovimento,
} from "@/lib/motion";
import { resumirConteudo } from "@/lib/progresso";
import styles from "./materias.module.css";

export default function MateriasPage() {
  return (
    <AuthGuard>
      <ListaDeMaterias />
      <TabBar />
    </AuthGuard>
  );
}

function ListaDeMaterias() {
  const { dados, carregando, erro } = useMaterias();

  return (
    <Tela className={styles.tela}>
      <Cabecalho />

      <div className={styles.rolagem}>
        {carregando && <ScreenLoader label="Carregando matérias" />}

        {erro && (
          <p className={styles.erro} role="alert">
            Não deu para carregar as matérias. {erro}
          </p>
        )}

        {dados && dados.length === 0 && (
          <p className={styles.vazio}>
            Nenhuma matéria cadastrada ainda. Elas aparecem aqui assim que você
            adicionar conteúdo.
          </p>
        )}

        {dados && dados.length > 0 && (
          <ul className={styles.lista} role="list">
            {dados.map((materia, indice) => (
              <CardDeMateria key={materia.id} materia={materia} indice={indice} />
            ))}
          </ul>
        )}

        {dados && <Sair />}
      </div>
    </Tela>
  );
}

/**
 * Sair fica no fim da lista, discreto.
 *
 * O protótipo não previu esse botão porque o app tem uma usuária só e ela
 * praticamente nunca sai. Mas precisa existir em algum lugar alcançável —
 * e ocupar o canto do cabeçalho com uma ação que ela usa uma vez por ano
 * seria roubar espaço do que ela usa todo dia.
 */
function Sair() {
  const { supabase } = useSession();
  const router = useRouter();

  async function sair() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <button type="button" className={styles.sair} onClick={sair}>
      Sair
    </button>
  );
}

/** O dia nunca muda enquanto a tela está aberta, então não há o que assinar. */
function assinarNada() {
  return () => {};
}

function lerDiaDaSemana() {
  const dia = new Date().toLocaleDateString("pt-BR", { weekday: "long" });
  return dia.charAt(0).toUpperCase() + dia.slice(1);
}

/** Vazio no servidor: o Next gera este HTML no build, e a data do deploy
    não é a data em que ela está estudando. */
function lerDiaNoServidor() {
  return "";
}

function Cabecalho() {
  const { theme, toggleTheme } = useTheme();
  const diaDaSemana = useSyncExternalStore(
    assinarNada,
    lerDiaDaSemana,
    lerDiaNoServidor,
  );

  return (
    <header className={styles.cabecalho}>
      <div>
        {/* Altura reservada mesmo vazio, para o título não pular ao hidratar. */}
        <span className={styles.eyebrow}>{diaDaSemana || " "}</span>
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
  );
}

function CardDeMateria({
  materia,
  indice,
}: {
  materia: MateriaResumo;
  indice: number;
}) {
  const reduzir = useReduzirMovimento();
  const transicao = useMotionPreset("ui");

  return (
    <motion.li
      initial={{ opacity: 0, y: reduzir ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...transicao, delay: atrasoEmCascata(indice, reduzir) }}
    >
      <Link href={`/materias/${materia.id}`} className={styles.card}>
        <div className={styles.cardTopo}>
          <h2 className={styles.cardNome}>{materia.nome}</h2>
          <span className={styles.cardPct}>{materia.progresso.pct}%</span>
        </div>
        <p className={styles.cardMeta}>
          {resumirConteudo(materia.topicos, materia.cartas, materia.questoes)}
        </p>
        <BarraDeProgresso pct={materia.progresso.pct} />
      </Link>
    </motion.li>
  );
}
