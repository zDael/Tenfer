"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, useAnimationControls } from "framer-motion";
import { AuthGuard } from "@/components/AuthGuard";
import { Tela } from "@/components/Tela";
import { ScreenLoader } from "@/components/ScreenLoader";
import { BarraDeProgresso } from "@/components/BarraDeProgresso";
import { CartaFlashcard } from "@/components/CartaFlashcard";
import { useSession } from "@/components/SessionProvider";
import {
  registrarRevisao,
  useBaralho,
  type Baralho,
  type Carta,
} from "@/lib/data/baralho";
import { useMotionPreset, useReduzirMovimento } from "@/lib/motion";
import styles from "./flashcards.module.css";

export default function FlashcardsPage() {
  return (
    <AuthGuard>
      <CarregarBaralho />
    </AuthGuard>
  );
}

function CarregarBaralho() {
  const { id } = useParams<{ id: string }>();
  const { dados, carregando, erro } = useBaralho(id);

  if (carregando) {
    return (
      <Tela className={styles.tela}>
        <Voltar materiaId={id} />
        <ScreenLoader label="Carregando cartas" />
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

  if (dados.cartas.length === 0) {
    return (
      <Tela className={styles.tela}>
        <Voltar materiaId={id} />
        <p className={styles.aviso}>
          Esta matéria ainda não tem flashcards.
        </p>
      </Tela>
    );
  }

  // `key` no baralho: trocar de matéria recomeça a sessão do zero em vez de
  // reaproveitar a fila da matéria anterior.
  return <Sessao key={dados.materiaId} baralho={dados} materiaId={id} />;
}

function Sessao({ baralho, materiaId }: { baralho: Baralho; materiaId: string }) {
  const { supabase, session } = useSession();
  const reduzir = useReduzirMovimento();
  const transicaoDeck = useMotionPreset("deck");
  const controles = useAnimationControls();

  /** Cartas que ainda faltam. Uma carta só sai daqui no "Sei". */
  const [fila, setFila] = useState<Carta[]>(baralho.cartas);
  const [virada, setVirada] = useState(false);
  /** Não-nulo enquanto a carta está saindo do baralho: trava toque duplo. */
  const [saindo, setSaindo] = useState<null | "sei" | "naosei">(null);
  /** Cartas que ela já marcou "Não sei" pelo menos uma vez nesta sessão. */
  const [revistas, setRevistas] = useState<Set<string>>(new Set());
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);

  const total = baralho.cartas.length;
  const resolvidas = total - fila.length;
  const atual = fila[0];
  const paraRever = fila.filter((c) => revistas.has(c.id)).length;
  const pct = Math.round((resolvidas / total) * 100);

  async function marcar(tipo: "sei" | "naosei") {
    // Só responde de carta virada: marcar sem ter visto o verso é engano.
    if (!virada || saindo || !atual || !session) return;

    // Tudo que vamos usar DEPOIS do await é capturado agora.
    // O `await controles.start` abaixo suspende esta função por ~400ms, e
    // qualquer re-render nesse meio-tempo (o erro de gravação, por exemplo)
    // deixaria as variáveis do escopo do render apontando para valores
    // antigos. Ler daqui em diante só destas constantes elimina a dúvida.
    const carta = atual;
    const filaAtual = fila;

    setSaindo(tipo);

    // Grava em segundo plano. A carta não pode esperar a rede para sair —
    // ela estuda no celular, às vezes com sinal ruim, e travar aqui
    // transformaria cada resposta numa espera.
    registrarRevisao(
      supabase,
      session.user.id,
      carta.id,
      tipo === "sei" ? "know" : "dontknow",
    ).catch(() => {
      setErroSalvar("Não deu para salvar esta revisão. O estudo continua.");
    });

    // "Sei" sai pela direita, "Não sei" pela esquerda. É a mesma direção do
    // gesto que a mão faria, e vira memória muscular depois de algumas cartas.
    await controles.start({
      x: reduzir ? 0 : tipo === "sei" ? 340 : -340,
      rotate: reduzir ? 0 : tipo === "sei" ? 8 : -8,
      opacity: 0,
      transition: transicaoDeck,
    });

    const proxima =
      tipo === "sei"
        ? filaAtual.slice(1)
        : // "Não sei" devolve a carta ao FIM da fila — ela volta ainda nesta
          // sessão. Isto NÃO é repetição espaçada: não há intervalo calculado,
          // nem nota, nem agenda para depois.
          [...filaAtual.slice(1), carta];

    // Reposiciona com o elemento ainda invisível, para a carta nova não
    // aparecer por um frame no lugar onde a anterior saiu.
    controles.set({
      x: 0,
      rotate: 0,
      opacity: 0,
      scale: reduzir ? 1 : 0.96,
    });

    setFila(proxima);
    if (tipo === "naosei") {
      setRevistas((atuais) => new Set(atuais).add(carta.id));
    }
    setVirada(false);
    setSaindo(null);

    if (proxima.length > 0) {
      await controles.start({
        x: 0,
        opacity: 1,
        scale: 1,
        transition: transicaoDeck,
      });
    }
  }

  function reiniciar() {
    controles.set({ x: 0, rotate: 0, opacity: 1, scale: 1 });
    setFila(baralho.cartas);
    setRevistas(new Set());
    setVirada(false);
    setSaindo(null);
  }

  if (fila.length === 0) {
    return (
      <Tela className={styles.tela}>
        <Voltar materiaId={materiaId} />
        <Concluido
          total={total}
          revistas={revistas.size}
          onReiniciar={reiniciar}
          materiaId={materiaId}
        />
      </Tela>
    );
  }

  const travado = !virada || saindo !== null;

  return (
    <Tela className={styles.tela}>
      <header className={styles.cabecalho}>
        <Voltar materiaId={materiaId} />
        <div className={styles.medidor}>
          <div className={styles.medidorTopo}>
            <span className={styles.posicao}>
              {resolvidas + 1} de {total}
            </span>
            <span className={styles.rever}>
              {paraRever > 0 ? `${paraRever} para rever` : ""}
            </span>
          </div>
          <BarraDeProgresso pct={pct} altura={5} />
        </div>
      </header>

      <div className={styles.mesa}>
        <div className={styles.pilha}>
          {/* Cartas decorativas atrás, só quando ainda existem cartas atrás. */}
          {fila.length > 2 && <span className={styles.sombra2} aria-hidden="true" />}
          {fila.length > 1 && <span className={styles.sombra1} aria-hidden="true" />}

          <motion.div className={styles.cartaAtiva} animate={controles}>
            <CartaFlashcard
              frente={atual.frente}
              verso={atual.verso}
              virada={virada}
              desabilitada={saindo !== null}
              onVirar={() => {
                if (!saindo) setVirada((v) => !v);
              }}
            />
          </motion.div>
        </div>
      </div>

      <footer className={styles.rodape}>
        {erroSalvar && (
          <p className={styles.erroSalvar} role="status">
            {erroSalvar}
          </p>
        )}

        <div
          className={styles.botoes}
          style={{ opacity: virada ? 1 : 0.45 }}
          aria-hidden={!virada}
        >
          <button
            type="button"
            className={`${styles.botao} ${styles.naoSei}`}
            onClick={() => marcar("naosei")}
            disabled={travado}
          >
            Não sei
          </button>
          <button
            type="button"
            className={`${styles.botao} ${styles.sei}`}
            onClick={() => marcar("sei")}
            disabled={travado}
          >
            Sei
          </button>
        </div>

        <p className={styles.dica}>
          {virada
            ? "“Não sei” devolve a carta ao fim do baralho"
            : "Vire a carta para responder"}
        </p>
      </footer>
    </Tela>
  );
}

function Concluido({
  total,
  revistas,
  onReiniciar,
  materiaId,
}: {
  total: number;
  revistas: number;
  onReiniciar: () => void;
  materiaId: string;
}) {
  const cartas = `${total} ${total === 1 ? "carta" : "cartas"}`;
  const revisao =
    revistas > 0
      ? `, sendo ${revistas} ${revistas === 1 ? "revista" : "revistas"}`
      : "";

  return (
    <div className={styles.fim}>
      <h1 className={styles.fimTitulo}>Baralho concluído</h1>
      <p className={styles.fimTexto}>
        Você passou por {cartas} nesta sessão{revisao}.
      </p>
      <div className={styles.fimAcoes}>
        <button type="button" className={styles.fimPrimario} onClick={onReiniciar}>
          Estudar de novo
        </button>
        <Link href={`/materias/${materiaId}`} className={styles.fimSecundario}>
          Voltar para a matéria
        </Link>
      </div>
    </div>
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
