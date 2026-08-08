"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { AuthGuard } from "@/components/AuthGuard";
import { Tela } from "@/components/Tela";
import { ScreenLoader } from "@/components/ScreenLoader";
import { BarraDeProgresso } from "@/components/BarraDeProgresso";
import { useSession } from "@/components/SessionProvider";
import { letraDaAlternativa } from "@/lib/alternativas";
import {
  abrirTentativa,
  duracaoDoQuiz,
  fecharTentativa,
  registrarResposta,
  useQuiz,
  type Questao,
  type QuizCarregado,
} from "@/lib/data/quiz";
import { formatarTempo, useContagemRegressiva } from "@/lib/useContagemRegressiva";
import {
  useEntrada,
  useEntradaPop,
  useMotionPreset,
  useReduzirMovimento,
} from "@/lib/motion";
import styles from "./quiz.module.css";

/** Abaixo disto o relógio vira âmbar. Nunca vermelho: pressa não é erro. */
const SEGUNDOS_DE_ALERTA = 60;

export default function QuizPage() {
  return (
    <AuthGuard>
      <CarregarQuiz />
    </AuthGuard>
  );
}

function CarregarQuiz() {
  const { id } = useParams<{ id: string }>();
  const { dados, carregando, erro } = useQuiz(id);

  if (carregando) {
    return (
      <Tela className={styles.tela}>
        <Voltar materiaId={id} />
        <ScreenLoader label="Carregando questões" />
      </Tela>
    );
  }

  if (erro || !dados) {
    return (
      <Tela className={styles.tela}>
        <Voltar materiaId={id} />
        <p className={styles.aviso} role="alert">
          {erro ? `Não deu para carregar. ${erro}` : "Matéria não encontrada."}
        </p>
      </Tela>
    );
  }

  if (dados.questoes.length === 0) {
    return (
      <Tela className={styles.tela}>
        <Voltar materiaId={id} />
        <p className={styles.aviso}>Esta matéria ainda não tem questões.</p>
      </Tela>
    );
  }

  return <Sessao key={dados.materiaId} quiz={dados} materiaId={id} />;
}

function Sessao({ quiz, materiaId }: { quiz: QuizCarregado; materiaId: string }) {
  const { supabase, session } = useSession();
  const total = quiz.questoes.length;

  const [fase, setFase] = useState<"quiz" | "resultado">("quiz");
  const [indice, setIndice] = useState(0);
  const [selecionada, setSelecionada] = useState<number | null>(null);
  const [revelada, setRevelada] = useState(false);
  /** Uma posição por questão. null = não respondida (o tempo acabou antes). */
  const [respostas, setRespostas] = useState<(number | null)[]>(
    () => Array(total).fill(null),
  );
  const [tentativaId, setTentativaId] = useState<string | null>(null);
  const [avisoGravacao, setAvisoGravacao] = useState<string | null>(null);

  const duracao = duracaoDoQuiz(total);
  const restante = useContagemRegressiva(duracao, fase === "quiz");
  const explicacaoRef = useRef<HTMLDivElement | null>(null);
  const tentativaPedida = useRef(false);
  const finalizando = useRef(false);

  const questao = quiz.questoes[indice];
  const acertos = respostas.filter(
    (r, i) => r !== null && r === quiz.questoes[i].correta,
  ).length;
  const respondidas = respostas.filter((r) => r !== null).length;

  // Abre a tentativa ao entrar na tela, para `started_at` ser a hora real.
  //
  // O `useRef` existe por causa do StrictMode: em desenvolvimento o React
  // monta, desmonta e monta de novo cada componente para expor efeitos mal
  // escritos. Sem a trava, isso criaria DUAS tentativas por quiz — e só no
  // ambiente de desenvolvimento, que é o pior tipo de bug para achar depois.
  useEffect(() => {
    if (tentativaPedida.current || !session) return;
    tentativaPedida.current = true;

    abrirTentativa(supabase, session.user.id, materiaId, total)
      .then(setTentativaId)
      .catch(() => {
        setAvisoGravacao(
          "Esta tentativa não será salva no histórico. O quiz funciona normalmente.",
        );
      });
  }, [supabase, session, materiaId, total]);

  // Rola até a explicação assim que ela aparece. Em enunciado longo a
  // revelação nasce abaixo da dobra, e sem isto ela confirmaria a resposta
  // e veria… a mesma tela de antes.
  useEffect(() => {
    if (!revelada) return;
    explicacaoRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [revelada]);

  async function finalizar(respostasFinais: (number | null)[]) {
    if (finalizando.current) return;
    finalizando.current = true;

    setFase("resultado");

    if (!tentativaId) return;
    const acertosFinais = respostasFinais.filter(
      (r, i) => r !== null && r === quiz.questoes[i].correta,
    ).length;

    fecharTentativa(supabase, tentativaId, acertosFinais).catch(() => {
      setAvisoGravacao("O resultado não chegou ao histórico.");
    });
  }

  // Tempo esgotado: encerra com o que ela respondeu até aqui.
  useEffect(() => {
    if (fase === "quiz" && restante === 0) {
      finalizar(respostas);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restante, fase]);

  function confirmar() {
    if (selecionada === null || revelada) return;

    const acertou = selecionada === questao.correta;
    const proximas = [...respostas];
    proximas[indice] = selecionada;

    setRespostas(proximas);
    setRevelada(true);

    if (tentativaId) {
      registrarResposta(
        supabase,
        tentativaId,
        questao.id,
        selecionada,
        acertou,
      ).catch(() => {
        setAvisoGravacao("Uma resposta não foi salva no histórico.");
      });
    }
  }

  function avancar() {
    if (indice + 1 >= total) {
      finalizar(respostas);
      return;
    }
    setIndice(indice + 1);
    setSelecionada(null);
    setRevelada(false);
  }

  if (fase === "resultado") {
    return (
      <Resultado
        quiz={quiz}
        respostas={respostas}
        acertos={acertos}
        respondidas={respondidas}
        materiaId={materiaId}
        aviso={avisoGravacao}
      />
    );
  }

  const poucoTempo = restante <= SEGUNDOS_DE_ALERTA;

  return (
    <Tela className={styles.tela}>
      <header className={styles.cabecalho}>
        <div className={styles.cabecalhoTopo}>
          <Voltar materiaId={materiaId} />
          <span className={styles.posicao}>
            Questão {indice + 1} de {total}
          </span>
          <span
            className={`${styles.relogio} ${poucoTempo ? styles.relogioAlerta : ""}`}
            role="timer"
            aria-label={`Tempo restante: ${formatarTempo(restante)}`}
          >
            <i aria-hidden="true" />
            {formatarTempo(restante)}
          </span>
        </div>
        <BarraDeProgresso
          pct={Math.round(((indice + (revelada ? 1 : 0)) / total) * 100)}
        />
      </header>

      <div className={styles.rolagem}>
        <p className={styles.enunciado}>{questao.enunciado}</p>

        <ul className={styles.alternativas} role="list">
          {questao.alternativas.map((texto, i) => (
            <Alternativa
              key={i}
              indice={i}
              texto={texto}
              selecionada={selecionada === i}
              revelada={revelada}
              correta={i === questao.correta}
              onEscolher={() => {
                if (!revelada) setSelecionada(i);
              }}
            />
          ))}
        </ul>

        {revelada && (
          <Explicacao
            ref={explicacaoRef}
            acertou={selecionada === questao.correta}
            letraCorreta={letraDaAlternativa(questao.correta)}
            texto={questao.explicacao}
          />
        )}

        {avisoGravacao && (
          <p className={styles.avisoGravacao} role="status">
            {avisoGravacao}
          </p>
        )}
      </div>

      <footer className={styles.rodape}>
        <button
          type="button"
          className={styles.principal}
          onClick={revelada ? avancar : confirmar}
          disabled={!revelada && selecionada === null}
        >
          {revelada
            ? indice + 1 >= total
              ? "Ver resultado"
              : "Próxima"
            : "Confirmar"}
        </button>
      </footer>
    </Tela>
  );
}

/**
 * Uma alternativa.
 *
 * Antes de confirmar, a seleção é só seleção: nenhuma cor de certo ou errado
 * aparece. É a regra do confira-e-revela — se a cor mudasse no toque, ela
 * responderia por tentativa e erro em vez de decidir.
 */
function Alternativa({
  indice,
  texto,
  selecionada,
  revelada,
  correta,
  onEscolher,
}: {
  indice: number;
  texto: string;
  selecionada: boolean;
  revelada: boolean;
  correta: boolean;
  onEscolher: () => void;
}) {
  const transicao = useMotionPreset("ui");
  const reduzir = useReduzirMovimento();

  let estado = styles.neutra;
  let marca = letraDaAlternativa(indice);

  if (!revelada) {
    if (selecionada) estado = styles.escolhida;
  } else if (correta) {
    estado = styles.certa;
    marca = "✓";
  } else if (selecionada) {
    estado = styles.errada;
    marca = "✕";
  } else {
    estado = styles.descartada;
  }

  return (
    <li>
      <motion.button
        type="button"
        className={`${styles.alternativa} ${estado}`}
        onClick={onEscolher}
        disabled={revelada}
        // A alternativa escolhida cresce 1,5%. É quase nada de propósito: só o
        // suficiente para confirmar o toque sem parecer que já respondeu.
        animate={{
          scale: !reduzir && selecionada && !revelada ? 1.015 : 1,
        }}
        transition={transicao}
        aria-pressed={selecionada}
      >
        <span className={styles.marca} aria-hidden="true">
          {marca}
        </span>
        <span className={styles.alternativaTexto}>
          {/* A letra também vai no rótulo acessível, senão o leitor de tela
              lê só o texto e ela perde a referência que a explicação usa. */}
          <span className="ee-visually-hidden">
            Alternativa {letraDaAlternativa(indice)}:{" "}
          </span>
          {texto}
        </span>
      </motion.button>
    </li>
  );
}

function Explicacao({
  ref,
  acertou,
  letraCorreta,
  texto,
}: {
  ref: React.RefObject<HTMLDivElement | null>;
  acertou: boolean;
  letraCorreta: string;
  texto: string | null;
}) {
  const transicao = useMotionPreset("pop");
  const entrada = useEntrada();

  return (
    <motion.div
      ref={ref}
      className={`${styles.explicacao} ${acertou ? styles.explicacaoCerta : ""}`}
      {...entrada}
      transition={transicao}
      role="status"
    >
      <span className={styles.explicacaoTitulo}>
        {acertou ? "Correto" : `Resposta correta: ${letraCorreta}`}
      </span>
      {texto && <p className={styles.explicacaoTexto}>{texto}</p>}
    </motion.div>
  );
}

function Resultado({
  quiz,
  respostas,
  acertos,
  respondidas,
  materiaId,
  aviso,
}: {
  quiz: QuizCarregado;
  respostas: (number | null)[];
  acertos: number;
  respondidas: number;
  materiaId: string;
  aviso: string | null;
}) {
  const transicao = useMotionPreset("pop");
  const entradaPlacar = useEntradaPop();

  const base = respondidas || quiz.questoes.length;
  const pct = base === 0 ? 0 : Math.round((acertos / base) * 100);

  const erradas = quiz.questoes
    .map((questao, i) => ({ questao, i, escolhida: respostas[i] }))
    .filter((x) => x.escolhida !== null && x.escolhida !== x.questao.correta);

  return (
    <Tela className={styles.tela}>
      <div className={styles.rolagemResultado}>
        <section className={styles.placar}>
          <span className={styles.eyebrow}>Quiz concluído</span>
          <motion.div
            className={styles.placarNumeros}
            {...entradaPlacar}
            transition={transicao}
          >
            <span className={styles.placarValor}>
              {acertos} de {base}
            </span>
            <span className={styles.placarPct}>{pct}%</span>
          </motion.div>

          <div className={styles.segmentos} aria-hidden="true">
            {quiz.questoes.map((questao, i) => {
              const escolhida = respostas[i];
              const classe =
                escolhida === null
                  ? styles.segNeutro
                  : escolhida === questao.correta
                    ? styles.segCerto
                    : styles.segErrado;
              return <span key={questao.id} className={classe} />;
            })}
          </div>

          <p className={styles.lead}>
            {erradas.length === 0
              ? respondidas === 0
                ? "O tempo acabou antes da primeira resposta."
                : "Nenhuma questão errada desta vez."
              : `${erradas.length} ${erradas.length === 1 ? "questão para revisar abaixo, com a explicação" : "questões para revisar abaixo, cada uma com a explicação"}.`}
          </p>
        </section>

        {erradas.length > 0 && (
          <section className={styles.revisao}>
            <h2 className={styles.eyebrow}>O que revisar</h2>
            {erradas.map(({ questao, i }) => (
              <CardDeRevisao key={questao.id} questao={questao} numero={i + 1} />
            ))}
          </section>
        )}

        {aviso && (
          <p className={styles.avisoGravacao} role="status">
            {aviso}
          </p>
        )}
      </div>

      <footer className={styles.rodapeResultado}>
        <Link href={`/materias/${materiaId}`} className={styles.principal}>
          Voltar para a matéria
        </Link>
        <Link href="/historico" className={styles.secundario}>
          Ver histórico
        </Link>
      </footer>
    </Tela>
  );
}

/**
 * O card de revisão é o motivo de a tela de resultado existir. O placar é só
 * a manchete; o aprendizado está aqui, no enunciado + resposta certa +
 * explicação, junto, sem precisar voltar ao quiz.
 */
function CardDeRevisao({ questao, numero }: { questao: Questao; numero: number }) {
  return (
    <article className={styles.cardRevisao}>
      <div className={styles.cardTopo}>
        <span className={styles.cardNumero}>Questão {numero}</span>
        <span className={styles.selo}>Errou</span>
      </div>

      <p className={styles.cardEnunciado}>{questao.enunciado}</p>

      <div className={styles.respostaCerta}>
        <span className={styles.respostaCertaTitulo}>Resposta correta</span>
        <span className={styles.respostaCertaTexto}>
          {letraDaAlternativa(questao.correta)} ·{" "}
          {questao.alternativas[questao.correta]}
        </span>
      </div>

      {questao.explicacao && (
        <p className={styles.cardExplicacao}>{questao.explicacao}</p>
      )}
    </article>
  );
}

function Voltar({ materiaId }: { materiaId: string }) {
  return (
    <Link
      href={`/materias/${materiaId}`}
      className={styles.voltar}
      aria-label="Voltar para a matéria"
    >
      <span aria-hidden="true">←</span>
    </Link>
  );
}
