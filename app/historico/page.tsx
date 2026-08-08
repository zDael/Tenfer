"use client";

import { useMemo } from "react";
import { AuthGuard } from "@/components/AuthGuard";
import { Tela } from "@/components/Tela";
import { TabBar } from "@/components/TabBar";
import { ScreenLoader } from "@/components/ScreenLoader";
import {
  rotuloDeData,
  rotuloDeHora,
  useHistorico,
  type Tentativa,
} from "@/lib/data/historico";
import styles from "./historico.module.css";

export default function HistoricoPage() {
  return (
    <AuthGuard>
      <Conteudo />
      <TabBar />
    </AuthGuard>
  );
}

function Conteudo() {
  const { dados, carregando, erro } = useHistorico();

  return (
    <Tela className={styles.tela}>
      <header className={styles.cabecalho}>
        <h1 className={styles.titulo}>Histórico</h1>
      </header>

      <div className={styles.rolagem}>
        {carregando && <ScreenLoader label="Carregando histórico" />}

        {erro && (
          <p className={styles.aviso} role="alert">
            Não deu para carregar o histórico. {erro}
          </p>
        )}

        {dados && dados.length === 0 && (
          <p className={styles.aviso}>
            Nenhum quiz feito ainda. As tentativas aparecem aqui com a data e a
            nota.
          </p>
        )}

        {dados && dados.length > 0 && <Lista tentativas={dados} />}
      </div>
    </Tela>
  );
}

/**
 * Sem gráficos, por decisão de produto: o histórico é para ela lembrar o que
 * já fez, não para virar painel de desempenho. Uma linha por tentativa,
 * agrupada por dia.
 */
function Lista({ tentativas }: { tentativas: Tentativa[] }) {
  // O agrupamento por dia acontece ANTES de renderizar.
  //
  // A primeira versão guardava a data anterior numa variável e a reatribuía
  // dentro do .map. Funcionava, mas dependia de o React renderizar os filhos
  // em ordem e uma única vez — o que ele não promete. Uma passada pura aqui
  // não depende de nada disso, e ainda deixa o HTML mais correto: cada dia
  // vira uma lista própria em vez de <p> soltos dentro de <li>.
  const grupos = useMemo(() => {
    const saida: { data: string; itens: Tentativa[] }[] = [];

    for (const tentativa of tentativas) {
      const data = rotuloDeData(tentativa.quando);
      const ultimo = saida[saida.length - 1];

      if (ultimo && ultimo.data === data) ultimo.itens.push(tentativa);
      else saida.push({ data, itens: [tentativa] });
    }

    return saida;
  }, [tentativas]);

  return (
    <div className={styles.lista}>
      {grupos.map((grupo) => (
        <section key={grupo.data}>
          <h2 className={styles.dia}>{grupo.data}</h2>
          <ul role="list">
            {grupo.itens.map((tentativa) => (
              <li key={tentativa.id}>
                <Linha tentativa={tentativa} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Linha({ tentativa }: { tentativa: Tentativa }) {
  const { acertos, total, concluida } = tentativa;

  // Nota alta ganha verde; o resto fica em tinta neutra. Nunca vermelho:
  // um histórico que pinta as notas baixas de vermelho vira lista de fracassos,
  // e a ideia é que ela volte aqui sem medo.
  const pct = concluida && acertos !== null && total > 0
    ? Math.round((acertos / total) * 100)
    : null;
  const destaque = pct !== null && pct >= 70;

  return (
    <div className={styles.linha}>
      <div className={styles.esquerda}>
        <span className={styles.assunto}>
          {tentativa.topico ?? tentativa.materia}
        </span>
        <span className={styles.materia}>
          {tentativa.topico ? tentativa.materia : "Matéria inteira"}
        </span>
      </div>

      <div className={styles.direita}>
        {concluida && acertos !== null ? (
          <>
            <span className={`${styles.nota} ${destaque ? styles.notaBoa : ""}`}>
              {acertos}/{total}
            </span>
            <span className={styles.detalhe}>
              {pct}% · {rotuloDeHora(tentativa.quando)}
            </span>
          </>
        ) : (
          <>
            <span className={styles.notaVazia}>—</span>
            <span className={styles.detalhe}>
              não concluído · {rotuloDeHora(tentativa.quando)}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
