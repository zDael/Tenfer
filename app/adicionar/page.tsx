"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { AuthGuard } from "@/components/AuthGuard";
import { Tela } from "@/components/Tela";
import { TabBar } from "@/components/TabBar";
import { Toast } from "@/components/Toast";
import { ScreenLoader } from "@/components/ScreenLoader";
import { useSession } from "@/components/SessionProvider";
import {
  letraDaAlternativa,
  MAX_ALTERNATIVAS,
  MIN_ALTERNATIVAS,
} from "@/lib/alternativas";
import {
  criarMateria,
  criarTopico,
  salvarFlashcard,
  salvarQuestao,
  useOpcoes,
} from "@/lib/data/cadastro";
import { BottomSheet } from "@/components/BottomSheet";
import { useEntrada, useMotionPreset } from "@/lib/motion";
import styles from "./adicionar.module.css";

type Tipo = "flashcard" | "questao";

const CHAVE_RASCUNHO = "tenfer-rascunho";
/** Pausa na digitação antes de gravar o rascunho. */
const PAUSA_MS = 800;
/** Quanto tempo o aviso "Rascunho salvo" fica na tela antes de sumir. */
const AVISO_MS = 1800;

export default function AdicionarPage() {
  return (
    <AuthGuard>
      <Formulario />
      <TabBar />
    </AuthGuard>
  );
}

type Rascunho = {
  tipo?: Tipo;
  frente?: string;
  verso?: string;
  enunciado?: string;
  alternativas?: string[];
  correta?: number;
  explicacao?: string;
};

/**
 * Lê o rascunho na PRIMEIRA renderização, e não num efeito.
 *
 * Dá para fazer assim porque este formulário nunca é renderizado no servidor:
 * o AuthGuard mostra o carregador até a sessão existir, então quando o
 * Formulario monta já estamos no navegador, com localStorage disponível. Não
 * há HTML do servidor para divergir.
 */
function lerRascunho(): Rascunho {
  try {
    const bruto = localStorage.getItem(CHAVE_RASCUNHO);
    if (!bruto) return {};

    const d: unknown = JSON.parse(bruto);
    if (typeof d !== "object" || d === null) return {};
    const r = d as Record<string, unknown>;

    return {
      tipo: r.tipo === "flashcard" || r.tipo === "questao" ? r.tipo : undefined,
      frente: typeof r.frente === "string" ? r.frente : undefined,
      verso: typeof r.verso === "string" ? r.verso : undefined,
      enunciado: typeof r.enunciado === "string" ? r.enunciado : undefined,
      alternativas:
        Array.isArray(r.alternativas) && r.alternativas.length >= MIN_ALTERNATIVAS
          ? r.alternativas.map(String).slice(0, MAX_ALTERNATIVAS)
          : undefined,
      correta: typeof r.correta === "number" ? r.correta : undefined,
      explicacao: typeof r.explicacao === "string" ? r.explicacao : undefined,
    };
  } catch {
    // Rascunho corrompido não pode impedir o cadastro. Segue vazio.
    return {};
  }
}

function Formulario() {
  const { supabase, session } = useSession();
  const {
    dados: materias,
    carregando,
    erro: erroCarga,
    recarregar,
  } = useOpcoes();

  // Inicializadores preguiçosos: rodam uma vez, no primeiro render.
  const [inicial] = useState(lerRascunho);

  const [tipo, setTipo] = useState<Tipo>(inicial.tipo ?? "flashcard");
  const [materiaEscolhida, setMateriaEscolhida] = useState("");
  const [topicoEscolhido, setTopicoEscolhido] = useState("");

  const [frente, setFrente] = useState(inicial.frente ?? "");
  const [verso, setVerso] = useState(inicial.verso ?? "");

  const [enunciado, setEnunciado] = useState(inicial.enunciado ?? "");
  const [alternativas, setAlternativas] = useState<string[]>(
    () => inicial.alternativas ?? Array(MIN_ALTERNATIVAS).fill(""),
  );
  const [correta, setCorreta] = useState(inicial.correta ?? 0);
  const [explicacao, setExplicacao] = useState(inicial.explicacao ?? "");

  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [mostrarRascunho, setMostrarRascunho] = useState(false);
  const [carimboRascunho, setCarimboRascunho] = useState(0);

  /** Qual painel de criação está aberto, se algum. */
  const [criando, setCriando] = useState<null | "materia" | "topico">(null);
  const [nomeNovo, setNomeNovo] = useState("");
  const [criandoAgora, setCriandoAgora] = useState(false);

  const primeiroCampo = useRef<HTMLTextAreaElement | null>(null);
  /** Só começa a salvar rascunho depois que ela digitar algo de verdade. */
  const digitou = useRef(false);

  // A seleção padrão é DERIVADA, não guardada por um efeito.
  //
  // Antes, um efeito escrevia a primeira matéria no estado assim que a lista
  // chegava — o que provoca um render extra e, se a lista chegar duas vezes,
  // pode brigar com a escolha dela. Aqui o valor vazio simplesmente significa
  // "ainda não escolhi", e a primeira da lista é o padrão.
  const materiaId = materiaEscolhida || materias?.[0]?.id || "";
  const materiaAtual = materias?.find((m) => m.id === materiaId) ?? null;
  const topicoId = topicoEscolhido || materiaAtual?.topicos[0]?.id || "";

  const conteudo = useMemo(
    () => ({ tipo, frente, verso, enunciado, alternativas, correta, explicacao }),
    [tipo, frente, verso, enunciado, alternativas, correta, explicacao],
  );

  // Grava depois da PAUSA na digitação, não a cada tecla: o indicador precisa
  // aparecer quando ela parou para pensar, e não piscar o tempo todo.
  useEffect(() => {
    if (!digitou.current) return;

    const id = setTimeout(() => {
      try {
        localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(conteudo));
        setMostrarRascunho(true);
        setCarimboRascunho((c) => c + 1);
      } catch {
        // Storage cheio ou bloqueado: perder o rascunho é aceitável, travar não.
      }
    }, PAUSA_MS);

    return () => clearTimeout(id);
  }, [conteudo]);

  // E some sozinho. Nada de "deseja descartar?".
  useEffect(() => {
    if (!mostrarRascunho) return;
    const id = setTimeout(() => setMostrarRascunho(false), AVISO_MS);
    return () => clearTimeout(id);
  }, [mostrarRascunho, carimboRascunho]);

  /**
   * Cria a matéria ou o tópico e já deixa selecionado.
   *
   * Selecionar sozinho é o ponto: ela abriu este painel no meio de cadastrar
   * uma carta, e ter que voltar e escolher na lista seria perder o fio.
   */
  async function confirmarCriacao() {
    const nome = nomeNovo.trim();
    if (!nome || criandoAgora) return;

    setCriandoAgora(true);
    setErro(null);

    try {
      if (criando === "materia") {
        const novaId = await criarMateria(supabase, nome);
        recarregar();
        setMateriaEscolhida(novaId);
        // Matéria nova nasce sem tópicos: o seletor de tópico fica vazio até
        // ela criar o primeiro, e o botão salvar continua desabilitado.
        setTopicoEscolhido("");
        setToast("Matéria criada");
      } else if (criando === "topico" && materiaId) {
        const novoId = await criarTopico(supabase, materiaId, nome);
        recarregar();
        setTopicoEscolhido(novoId);
        setToast("Tópico criado");
      }

      setNomeNovo("");
      setCriando(null);
    } catch (e) {
      setErro(
        e instanceof Error ? `Não deu para criar. ${e.message}` : "Não deu para criar.",
      );
      setCriando(null);
    } finally {
      setCriandoAgora(false);
    }
  }

  function marcarDigitacao() {
    digitou.current = true;
    if (erro) setErro(null);
  }

  // ---- Alternativas --------------------------------------------------------
  function mudarAlternativa(indice: number, valor: string) {
    marcarDigitacao();
    setAlternativas((atuais) =>
      atuais.map((a, i) => (i === indice ? valor : a)),
    );
  }

  function adicionarAlternativa() {
    if (alternativas.length >= MAX_ALTERNATIVAS) return;
    marcarDigitacao();
    setAlternativas((atuais) => [...atuais, ""]);
  }

  function removerAlternativa(indice: number) {
    if (alternativas.length <= MIN_ALTERNATIVAS) return;
    marcarDigitacao();
    setAlternativas((atuais) => atuais.filter((_, i) => i !== indice));

    // A correta acompanha a remoção: se a marcada saiu, volta para a A;
    // se estava depois, sobe uma posição. Sem isto a resposta certa passaria
    // a apontar para a alternativa errada, em silêncio.
    setCorreta((atual) => {
      if (atual === indice) return 0;
      if (atual > indice) return atual - 1;
      return atual;
    });
  }

  // ---- Salvar --------------------------------------------------------------
  function validar(): string | null {
    if (!topicoId) return "Escolha a matéria e o tópico.";

    if (tipo === "flashcard") {
      if (!frente.trim()) return "A frente da carta está vazia.";
      if (!verso.trim()) return "O verso da carta está vazio.";
      return null;
    }

    if (!enunciado.trim()) return "O enunciado está vazio.";
    const vazia = alternativas.findIndex((a) => !a.trim());
    if (vazia >= 0) {
      return `A alternativa ${letraDaAlternativa(vazia)} está vazia.`;
    }
    return null;
  }

  async function salvarECriarOutra() {
    const problema = validar();
    if (problema) {
      setErro(problema);
      return;
    }
    if (!session) return;

    setSalvando(true);
    setErro(null);

    try {
      if (tipo === "flashcard") {
        await salvarFlashcard(supabase, session.user.id, topicoId, frente, verso);
        setFrente("");
        setVerso("");
        setToast("Flashcard salvo");
      } else {
        await salvarQuestao(
          supabase,
          session.user.id,
          topicoId,
          enunciado,
          alternativas,
          correta,
          explicacao,
        );
        setEnunciado("");
        setAlternativas(Array(MIN_ALTERNATIVAS).fill(""));
        setCorreta(0);
        setExplicacao("");
        setToast("Questão salva");
      }

      // Matéria e tópico ficam como estão: ela está cadastrando um lote do
      // mesmo assunto, e reescolher os dois a cada carta seria o atrito que
      // faz desistir na quinta.
      digitou.current = false;
      localStorage.removeItem(CHAVE_RASCUNHO);
      setMostrarRascunho(false);

      // O foco volta para o primeiro campo, para ela já digitar a próxima
      // sem procurar onde tocar.
      primeiroCampo.current?.focus();
    } catch (e) {
      setErro(
        e instanceof Error ? `Não deu para salvar. ${e.message}` : "Não deu para salvar.",
      );
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <Tela className={styles.tela}>
        <ScreenLoader label="Carregando matérias" />
      </Tela>
    );
  }

  if (erroCarga || !materias) {
    return (
      <Tela className={styles.tela}>
        <p className={styles.aviso} role="alert">
          Não deu para carregar as matérias. {erroCarga}
        </p>
      </Tela>
    );
  }

  return (
    <Tela className={styles.tela}>
      <header className={styles.cabecalho}>
        <div className={styles.cabecalhoTopo}>
          <h1 className={styles.titulo}>Adicionar</h1>
          <span
            className={styles.rascunho}
            style={{ opacity: mostrarRascunho ? 1 : 0 }}
            aria-hidden={!mostrarRascunho}
          >
            Rascunho salvo
          </span>
        </div>

        <Link href="/adicionar/importar" className={styles.linkImportar}>
          ⭱ Importar várias de uma planilha
        </Link>

        <SeletorDeTipo
          tipo={tipo}
          aoTrocar={(novo) => {
            setTipo(novo);
            setErro(null);
          }}
        />
      </header>

      <div className={styles.rolagem}>
        <div className={styles.seletores}>
          <div className={styles.seletor}>
            <label className="ee-visually-hidden" htmlFor="materia">
              Matéria
            </label>
            <select
              id="materia"
              className={styles.select}
              value={materiaId}
              disabled={materias.length === 0}
              onChange={(e) => {
                const nova = materias.find((m) => m.id === e.target.value);
                setMateriaEscolhida(e.target.value);
                setTopicoEscolhido(nova?.topicos[0]?.id ?? "");
              }}
            >
              {materias.length === 0 && <option value="">Nenhuma matéria</option>}
              {materias.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={styles.novo}
              onClick={() => {
                setNomeNovo("");
                setCriando("materia");
              }}
              aria-label="Criar matéria"
              title="Criar matéria"
            >
              +
            </button>
          </div>

          <div className={styles.seletor}>
            <label className="ee-visually-hidden" htmlFor="topico">
              Tópico
            </label>
            <select
              id="topico"
              className={styles.select}
              value={topicoId}
              onChange={(e) => setTopicoEscolhido(e.target.value)}
              disabled={!materiaAtual || materiaAtual.topicos.length === 0}
            >
              {(!materiaAtual || materiaAtual.topicos.length === 0) && (
                <option value="">Sem tópicos</option>
              )}
              {materiaAtual?.topicos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={styles.novo}
              onClick={() => {
                setNomeNovo("");
                setCriando("topico");
              }}
              disabled={!materiaId}
              aria-label="Criar tópico"
              title={materiaId ? "Criar tópico" : "Escolha uma matéria primeiro"}
            >
              +
            </button>
          </div>
        </div>

        {materias.length === 0 && (
          <p className={styles.dicaVazia}>
            Nenhuma matéria ainda. Toque no + para criar a primeira.
          </p>
        )}

        {materiaAtual && materiaAtual.topicos.length === 0 && (
          <p className={styles.dicaVazia}>
            Esta matéria não tem tópicos. Toque no + ao lado para criar um.
          </p>
        )}

        {tipo === "flashcard" ? (
          <div className={styles.grupo}>
            <Campo
              rotulo="Frente"
              id="frente"
              linhas={3}
              valor={frente}
              refCampo={primeiroCampo}
              placeholder="A pergunta, curta"
              aoMudar={(v) => {
                marcarDigitacao();
                setFrente(v);
              }}
            />
            <Campo
              rotulo="Verso"
              id="verso"
              linhas={6}
              valor={verso}
              placeholder="A resposta"
              aoMudar={(v) => {
                marcarDigitacao();
                setVerso(v);
              }}
            />
          </div>
        ) : (
          <div className={styles.grupo}>
            <Campo
              rotulo="Enunciado"
              id="enunciado"
              linhas={4}
              valor={enunciado}
              refCampo={primeiroCampo}
              placeholder="A pergunta da questão"
              aoMudar={(v) => {
                marcarDigitacao();
                setEnunciado(v);
              }}
            />

            <div className={styles.bloco}>
              <div className={styles.blocoTopo}>
                <span className={styles.rotulo}>Alternativas</span>
                <span className={styles.ajuda}>
                  toque no círculo para marcar a correta
                </span>
              </div>

              {/* O grupo de rádio É a coluna de letras. Não existe uma coluna
                  separada de seleção: o círculo com a letra faz os dois papéis. */}
              <div
                className={styles.alternativas}
                role="radiogroup"
                aria-label="Alternativa correta"
              >
                {alternativas.map((valor, i) => (
                  <LinhaDeAlternativa
                    key={i}
                    indice={i}
                    valor={valor}
                    correta={correta === i}
                    podeRemover={alternativas.length > MIN_ALTERNATIVAS}
                    aoMarcar={() => setCorreta(i)}
                    aoMudar={(v) => mudarAlternativa(i, v)}
                    aoRemover={() => removerAlternativa(i)}
                  />
                ))}
              </div>

              {alternativas.length < MAX_ALTERNATIVAS && (
                <button
                  type="button"
                  className={styles.adicionar}
                  onClick={adicionarAlternativa}
                >
                  + Alternativa
                </button>
              )}
            </div>

            <Campo
              rotulo="Explicação"
              id="explicacao"
              linhas={4}
              valor={explicacao}
              placeholder="É o que você vai reler na tela de resultado"
              aoMudar={(v) => {
                marcarDigitacao();
                setExplicacao(v);
              }}
            />
          </div>
        )}

        {erro && (
          <p className={styles.erro} role="alert">
            {erro}
          </p>
        )}
      </div>

      <footer className={styles.rodape}>
        <button
          type="button"
          className={styles.salvar}
          onClick={salvarECriarOutra}
          disabled={salvando || !topicoId}
        >
          {salvando ? "Salvando…" : "Salvar e criar outra"}
        </button>
      </footer>

      <BottomSheet
        aberto={criando !== null}
        titulo={criando === "materia" ? "Nova matéria" : "Novo tópico"}
        aoFechar={() => setCriando(null)}
      >
        <input
          type="text"
          className={styles.inputSheet}
          value={nomeNovo}
          placeholder={criando === "materia" ? "Nome da matéria" : "Nome do tópico"}
          aria-label={criando === "materia" ? "Nome da matéria" : "Nome do tópico"}
          onChange={(e) => setNomeNovo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") confirmarCriacao();
          }}
        />
        <button
          type="button"
          className={styles.salvar}
          onClick={confirmarCriacao}
          disabled={!nomeNovo.trim() || criandoAgora}
        >
          {criandoAgora ? "Criando…" : "Criar"}
        </button>
      </BottomSheet>

      <Toast mensagem={toast} aoSumir={() => setToast(null)} />
    </Tela>
  );
}

/** Alternador Flashcard / Questão, com a pastilha deslizando por baixo. */
function SeletorDeTipo({
  tipo,
  aoTrocar,
}: {
  tipo: Tipo;
  aoTrocar: (novo: Tipo) => void;
}) {
  const transicao = useMotionPreset("ui");

  return (
    <div className={styles.abas} role="tablist" aria-label="Tipo de conteúdo">
      <motion.span
        className={styles.pastilha}
        animate={{ left: tipo === "flashcard" ? "3px" : "calc(50% + 0px)" }}
        transition={transicao}
        aria-hidden="true"
      />
      {(["flashcard", "questao"] as const).map((valor) => (
        <button
          key={valor}
          type="button"
          role="tab"
          aria-selected={tipo === valor}
          className={`${styles.aba} ${tipo === valor ? styles.abaAtiva : ""}`}
          onClick={() => aoTrocar(valor)}
        >
          {valor === "flashcard" ? "Flashcard" : "Questão"}
        </button>
      ))}
    </div>
  );
}

function Campo({
  rotulo,
  id,
  linhas,
  valor,
  placeholder,
  aoMudar,
  refCampo,
}: {
  rotulo: string;
  id: string;
  linhas: number;
  valor: string;
  placeholder: string;
  aoMudar: (valor: string) => void;
  refCampo?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  return (
    <div className={styles.campo}>
      <label className={styles.rotulo} htmlFor={id}>
        {rotulo}
      </label>
      <textarea
        id={id}
        ref={refCampo}
        rows={linhas}
        className={styles.textarea}
        value={valor}
        placeholder={placeholder}
        onChange={(e) => aoMudar(e.target.value)}
      />
    </div>
  );
}

function LinhaDeAlternativa({
  indice,
  valor,
  correta,
  podeRemover,
  aoMarcar,
  aoMudar,
  aoRemover,
}: {
  indice: number;
  valor: string;
  correta: boolean;
  podeRemover: boolean;
  aoMarcar: () => void;
  aoMudar: (valor: string) => void;
  aoRemover: () => void;
}) {
  const transicao = useMotionPreset("ui");
  const entrada = useEntrada();
  const letra = letraDaAlternativa(indice);

  return (
    <motion.div
      className={styles.linhaAlternativa}
      {...entrada}
      transition={transicao}
    >
      <button
        type="button"
        role="radio"
        aria-checked={correta}
        aria-label={`Marcar alternativa ${letra} como correta`}
        className={`${styles.letra} ${correta ? styles.letraCorreta : ""}`}
        onClick={aoMarcar}
      >
        {letra}
      </button>

      <input
        type="text"
        className={`${styles.inputAlternativa} ${correta ? styles.inputCorreta : ""}`}
        value={valor}
        placeholder={`Alternativa ${letra}`}
        aria-label={`Texto da alternativa ${letra}`}
        onChange={(e) => aoMudar(e.target.value)}
      />

      <button
        type="button"
        className={styles.remover}
        onClick={aoRemover}
        disabled={!podeRemover}
        aria-label={`Remover alternativa ${letra}`}
        title={
          podeRemover
            ? undefined
            : `São necessárias ao menos ${MIN_ALTERNATIVAS} alternativas`
        }
      >
        ×
      </button>
    </motion.div>
  );
}
