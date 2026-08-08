"use client";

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
  let dataAnterior: string | null = null;

  return (
    <ul className={styles.lista} role="list">
      {tentativas.map((tentativa) => {
        const data = rotuloDeData(tentativa.quando);
        // O cabeçalho de data só aparece quando o dia muda.
        const mostrarData = data !== dataAnterior;
        dataAnterior = data;

        return (
          <li key={tentativa.id}>
            {mostrarData && <p className={styles.dia}>{data}</p>}
            <Linha tentativa={tentativa} />
          </li>
        );
      })}
    </ul>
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
