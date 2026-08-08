"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import { salvarFlashcard, salvarQuestao, useOpcoes } from "@/lib/data/cadastro";
import { useMotionPreset } from "@/lib/motion";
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

function Formulario() {
  const { supabase, session } = useSession();
  const { dados: materias, carregando, erro: erroCarga } = useOpcoes();

  const [tipo, setTipo] = useState<Tipo>("flashcard");
  const [materiaId, setMateriaId] = useState("");
  const [topicoId, setTopicoId] = useState("");

  const [frente, setFrente] = useState("");
  const [verso, setVerso] = useState("");

  const [enunciado, setEnunciado] = useState("");
  const [alternativas, setAlternativas] = useState<string[]>(() =>
    Array(MIN_ALTERNATIVAS).fill(""),
  );
  const [correta, setCorreta] = useState(0);
  const [explicacao, setExplicacao] = useState("");

  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [mostrarRascunho, setMostrarRascunho] = useState(false);
  const [carimboRascunho, setCarimboRascunho] = useState(0);

  const primeiroCampo = useRef<HTMLTextAreaElement | null>(null);
  /** Só começa a salvar rascunho depois que ela digitar algo de verdade. */
  const digitou = useRef(false);

  const materiaAtual = materias?.find((m) => m.id === materiaId) ?? null;

  // Escolhe a primeira matéria e o primeiro tópico assim que a lista chega.
  useEffect(() => {
    if (!materias || materias.length === 0 || materiaId) return;
    const primeira = materias[0];
    setMateriaId(primeira.id);
    setTopicoId(primeira.topicos[0]?.id ?? "");
  }, [materias, materiaId]);

  // ---- Rascunho automático -------------------------------------------------
  // Recupera o que ficou pela metade. Sem modal, sem perguntar: o texto
  // simplesmente está lá quando ela volta.
  useEffect(() => {
    try {
      const bruto = localStorage.getItem(CHAVE_RASCUNHO);
      if (!bruto) return;
      const d = JSON.parse(bruto);
      if (d.tipo === "flashcard" || d.tipo === "questao") setTipo(d.tipo);
      if (typeof d.frente === "string") setFrente(d.frente);
      if (typeof d.verso === "string") setVerso(d.verso);
      if (typeof d.enunciado === "string") setEnunciado(d.enunciado);
      if (Array.isArray(d.alternativas) && d.alternativas.length >= MIN_ALTERNATIVAS) {
        setAlternativas(d.alternativas.map(String).slice(0, MAX_ALTERNATIVAS));
      }
      if (typeof d.correta === "number") setCorreta(d.correta);
      if (typeof d.explicacao === "string") setExplicacao(d.explicacao);
    } catch {
      // Rascunho corrompido não pode impedir o cadastro. Segue vazio.
    }
  }, []);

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

  if (materias.length === 0) {
    return (
      <Tela className={styles.tela}>
        <p className={styles.aviso}>
          Nenhuma matéria cadastrada. É preciso ter matéria e tópico antes de
          adicionar conteúdo.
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
          <label className="ee-visually-hidden" htmlFor="materia">
            Matéria
          </label>
          <select
            id="materia"
            className={styles.select}
            value={materiaId}
            onChange={(e) => {
              const nova = materias.find((m) => m.id === e.target.value);
              setMateriaId(e.target.value);
              setTopicoId(nova?.topicos[0]?.id ?? "");
            }}
          >
            {materias.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>

          <label className="ee-visually-hidden" htmlFor="topico">
            Tópico
          </label>
          <select
            id="topico"
            className={styles.select}
            value={topicoId}
            onChange={(e) => setTopicoId(e.target.value)}
            disabled={!materiaAtual || materiaAtual.topicos.length === 0}
          >
            {materiaAtual?.topicos.length === 0 && (
              <option value="">Sem tópicos</option>
            )}
            {materiaAtual?.topicos.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </div>

        {materiaAtual && materiaAtual.topicos.length === 0 && (
          <p className={styles.dicaVazia}>
            Esta matéria não tem tópicos. Escolha outra para conseguir salvar.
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
  const letra = letraDaAlternativa(indice);

  return (
    <motion.div
      className={styles.linhaAlternativa}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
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
