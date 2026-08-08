"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AuthGuard } from "@/components/AuthGuard";
import { Tela } from "@/components/Tela";
import { TabBar } from "@/components/TabBar";
import { ScreenLoader } from "@/components/ScreenLoader";
import { BottomSheet } from "@/components/BottomSheet";
import { useSession } from "@/components/SessionProvider";
import {
  excluirMateria,
  renomearMateria,
  useMateria,
  type TopicoResumo,
} from "@/lib/data/materias";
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
  const { dados, carregando, erro, recarregar } = useMateria(id);
  const [editando, setEditando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);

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
        <div className={styles.cabecalhoTopo}>
          <Voltar />
          <div className={styles.cabecalhoAcoes}>
            <button
              type="button"
              className={styles.iconeBotao}
              onClick={() => setEditando(true)}
              aria-label="Renomear matéria"
              title="Renomear"
            >
              ✎
            </button>
            <button
              type="button"
              className={styles.iconeBotao}
              onClick={() => setExcluindo(true)}
              aria-label="Excluir matéria"
              title="Excluir"
            >
              🗑
            </button>
          </div>
        </div>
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

      <SheetRenomear
        aberto={editando}
        materiaId={id}
        nomeAtual={dados.nome}
        aoFechar={() => setEditando(false)}
        aoRenomear={recarregar}
      />
      <SheetExcluir
        aberto={excluindo}
        materiaId={id}
        nome={dados.nome}
        aoFechar={() => setExcluindo(false)}
      />
    </Tela>
  );
}

function SheetRenomear({
  aberto,
  materiaId,
  nomeAtual,
  aoFechar,
  aoRenomear,
}: {
  aberto: boolean;
  materiaId: string;
  nomeAtual: string;
  aoFechar: () => void;
  aoRenomear: () => void;
}) {
  const { supabase } = useSession();
  const [nome, setNome] = useState(nomeAtual);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar() {
    const limpo = nome.trim();
    if (!limpo || limpo === nomeAtual) {
      aoFechar();
      return;
    }

    setSalvando(true);
    setErro(null);
    try {
      await renomearMateria(supabase, materiaId, limpo);
      aoRenomear();
      aoFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para renomear.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <BottomSheet
      aberto={aberto}
      titulo="Renomear matéria"
      aoFechar={() => {
        setNome(nomeAtual);
        setErro(null);
        aoFechar();
      }}
    >
      <input
        type="text"
        className={styles.inputSheet}
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") salvar();
        }}
        aria-label="Nome da matéria"
      />
      {erro && (
        <p className={styles.erroSheet} role="alert">
          {erro}
        </p>
      )}
      <button
        type="button"
        className={styles.salvarSheet}
        onClick={salvar}
        disabled={salvando || !nome.trim()}
      >
        {salvando ? "Salvando…" : "Salvar"}
      </button>
    </BottomSheet>
  );
}

/**
 * Excluir uma matéria apaga tudo dentro dela — tópicos, flashcards, questões
 * — e todo o progresso ligado a esse conteúdo, de QUALQUER conta que tenha
 * estudado por ali, não só a de quem está apagando. O conteúdo é
 * compartilhado entre contas autenticadas; o RLS nem deixa esta tela
 * enxergar quanto progresso alheio existe para avisar um número exato.
 *
 * Por isso a trava não é um "tem certeza?" — é digitar o nome da matéria,
 * letra por letra, para o botão destravar. É irreversível e o efeito passa
 * de uma conta só.
 */
function SheetExcluir({
  aberto,
  materiaId,
  nome,
  aoFechar,
}: {
  aberto: boolean;
  materiaId: string;
  nome: string;
  aoFechar: () => void;
}) {
  const { supabase } = useSession();
  const router = useRouter();
  const [confirmacao, setConfirmacao] = useState("");
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const liberado = confirmacao.trim() === nome;

  async function excluir() {
    if (!liberado || excluindo) return;

    setExcluindo(true);
    setErro(null);
    try {
      await excluirMateria(supabase, materiaId);
      router.replace("/materias");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para excluir.");
      setExcluindo(false);
    }
  }

  return (
    <BottomSheet
      aberto={aberto}
      titulo="Excluir matéria"
      aoFechar={() => {
        setConfirmacao("");
        setErro(null);
        aoFechar();
      }}
    >
      <p className={styles.avisoExclusao}>
        Isso apaga <strong>{nome}</strong> e tudo dentro dela — tópicos,
        flashcards, questões — junto com todo o progresso salvo sobre esse
        conteúdo, inclusive de outras contas. Não tem como desfazer.
      </p>
      <label className={styles.rotuloSheet} htmlFor="confirmar-nome">
        Digite <strong>{nome}</strong> para confirmar
      </label>
      <input
        id="confirmar-nome"
        type="text"
        className={styles.inputSheet}
        value={confirmacao}
        onChange={(e) => setConfirmacao(e.target.value)}
        autoComplete="off"
        autoCapitalize="off"
      />
      {erro && (
        <p className={styles.erroSheet} role="alert">
          {erro}
        </p>
      )}
      <button
        type="button"
        className={styles.excluirSheet}
        onClick={excluir}
        disabled={!liberado || excluindo}
      >
        {excluindo ? "Excluindo…" : "Excluir definitivamente"}
      </button>
    </BottomSheet>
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
