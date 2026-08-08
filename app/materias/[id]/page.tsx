"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AuthGuard } from "@/components/AuthGuard";
import { Tela } from "@/components/Tela";
import { TabBar } from "@/components/TabBar";
import { ScreenLoader } from "@/components/ScreenLoader";
import { useMateria, type TopicoResumo } from "@/lib/data/materias";
import { resumirConteudo } from "@/lib/progresso";
import styles from "./materia.module.css";

export default function MateriaPage() {
  return (
    <AuthGuard>
      <DetalheDaMateria />
      <TabBar />
    </AuthGuard>
  );
}

function DetalheDaMateria() {
  // `useParams` lê o segmento dinâmico da URL. O nome `id` vem do nome da
  // pasta: app/materias/[id]/page.tsx. É o equivalente do useParams do
  // React Router, só que a rota é definida pela estrutura de pastas.
  const { id } = useParams<{ id: string }>();
  const { dados, carregando, erro } = useMateria(id);

  if (carregando) {
    return (
      <Tela className={styles.tela}>
        <Voltar />
        <ScreenLoader label="Carregando matéria" />
      </Tela>
    );
  }

  if (erro || !dados) {
    return (
      <Tela className={styles.tela}>
        <Voltar />
        <p className={styles.erro} role="alert">
          {erro ? `Não deu para carregar. ${erro}` : "Matéria não encontrada."}
        </p>
      </Tela>
    );
  }

  const temCartas = dados.cartas > 0;
  const temQuestoes = dados.questoes > 0;

  return (
    <Tela className={styles.tela}>
      <header className={styles.cabecalho}>
        <Voltar />
        <h1 className={styles.titulo}>{dados.nome}</h1>
        <p className={styles.meta}>
          {resumirConteudo(dados.topicos.length, dados.cartas, dados.questoes)}
          {" · "}
          {dados.progresso.pct}% visto
        </p>
      </header>

      <div className={styles.acoes}>
        <CartaoDeAcao
          href={`/materias/${id}/flashcards`}
          titulo="Flashcards"
          contagem={`${dados.cartas} ${dados.cartas === 1 ? "carta" : "cartas"}`}
          habilitado={temCartas}
          destaque
          icone={
            <span className={styles.iconeCartas} aria-hidden="true">
              <i />
              <i />
            </span>
          }
        />
        <CartaoDeAcao
          href={`/materias/${id}/quiz`}
          titulo="Quiz"
          contagem={`${dados.questoes} ${dados.questoes === 1 ? "questão" : "questões"}`}
          habilitado={temQuestoes}
          icone={
            <span className={styles.iconeQuiz} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          }
        />
      </div>

      <div className={styles.rolagem}>
        <h2 className={styles.secao}>Tópicos</h2>
        {dados.topicos.length === 0 ? (
          <p className={styles.vazio}>
            Esta matéria ainda não tem tópicos.
          </p>
        ) : (
          <ul className={styles.topicos} role="list">
            {dados.topicos.map((topico) => (
              <LinhaDeTopico key={topico.id} topico={topico} />
            ))}
          </ul>
        )}
      </div>
    </Tela>
  );
}

function Voltar() {
  return (
    <Link href="/materias" className={styles.voltar} aria-label="Voltar para matérias">
      <span aria-hidden="true">←</span>
    </Link>
  );
}

function CartaoDeAcao({
  href,
  titulo,
  contagem,
  habilitado,
  destaque = false,
  icone,
}: {
  href: string;
  titulo: string;
  contagem: string;
  habilitado: boolean;
  destaque?: boolean;
  icone: React.ReactNode;
}) {
  const classe = [
    styles.acao,
    destaque ? styles.acaoDestaque : "",
    habilitado ? "" : styles.acaoDesabilitada,
  ]
    .filter(Boolean)
    .join(" ");

  const conteudo = (
    <>
      {icone}
      <span className={styles.acaoTexto}>
        <span className={styles.acaoTitulo}>{titulo}</span>
        <span className={styles.acaoContagem}>
          {habilitado ? contagem : "nada cadastrado"}
        </span>
      </span>
    </>
  );

  // Sem conteúdo, vira um <div> em vez de link: um alvo de toque que não faz
  // nada é pior que um alvo visivelmente apagado.
  if (!habilitado) {
    return (
      <div className={classe} aria-disabled="true">
        {conteudo}
      </div>
    );
  }

  return (
    <Link href={href} className={classe}>
      {conteudo}
    </Link>
  );
}

/**
 * Um segmento por item quando são poucos — dá para ver "faltam 3" de relance,
 * sem ler número. Acima de 12 itens os segmentos ficariam fios de cabelo em
 * 375px, então vira barra contínua.
 */
const MAX_SEGMENTOS = 12;

function LinhaDeTopico({ topico }: { topico: TopicoResumo }) {
  const rotulo = `${topico.vistos} de ${topico.itens} vistos`;

  return (
    <li className={styles.topico}>
      <div className={styles.topicoTopo}>
        <span className={styles.topicoNome}>{topico.nome}</span>
        <span className={styles.topicoContagem}>
          {topico.itens === 0 ? "vazio" : `${topico.vistos}/${topico.itens}`}
        </span>
      </div>

      {topico.itens > 0 && (
        <div
          className={styles.segmentos}
          role="img"
          aria-label={`${topico.nome}: ${rotulo}`}
        >
          {topico.itens <= MAX_SEGMENTOS ? (
            Array.from({ length: topico.itens }, (_, i) => (
              <span
                key={i}
                className={i < topico.vistos ? styles.segCheio : styles.segVazio}
              />
            ))
          ) : (
            <span className={styles.barraTrilha}>
              <span
                className={styles.barraCheia}
                style={{
                  width: `${Math.round((topico.vistos / topico.itens) * 100)}%`,
                }}
              />
            </span>
          )}
        </div>
      )}
    </li>
  );
}
