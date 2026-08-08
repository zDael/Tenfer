"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AuthGuard } from "@/components/AuthGuard";
import { Tela } from "@/components/Tela";
import { useSession } from "@/components/SessionProvider";
import {
  gerarModeloFlashcardsCsv,
  gerarModeloQuestoesCsv,
  importarFlashcards,
  importarQuestoes,
  parseFlashcardsCsv,
  parseQuestoesCsv,
  type ErroDeLinha,
  type FlashcardImportado,
  type QuestaoImportada,
  type ResultadoParse,
} from "@/lib/data/importar";
import styles from "./importar.module.css";

type Tipo = "flashcard" | "questao";

/** Dispara o download de um texto como arquivo, sem precisar de servidor. */
function baixarArquivo(nome: string, conteudo: string) {
  const blob = new Blob([conteudo], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ImportarPage() {
  return (
    <AuthGuard>
      <Formulario />
    </AuthGuard>
  );
}

function Formulario() {
  const { supabase, session } = useSession();
  const [tipo, setTipo] = useState<Tipo>("flashcard");
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);
  const [resultado, setResultado] = useState<
    ResultadoParse<FlashcardImportado> | ResultadoParse<QuestaoImportada> | null
  >(null);
  const [importando, setImportando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<number | null>(null);
  const arquivoRef = useRef<HTMLInputElement | null>(null);

  function trocarTipo(novo: Tipo) {
    setTipo(novo);
    limpar();
  }

  function limpar() {
    setNomeArquivo(null);
    setResultado(null);
    setErro(null);
    setSucesso(null);
    if (arquivoRef.current) arquivoRef.current.value = "";
  }

  function baixarModelo() {
    if (tipo === "flashcard") {
      baixarArquivo("tenfer-flashcards-modelo.csv", gerarModeloFlashcardsCsv());
    } else {
      baixarArquivo("tenfer-questoes-modelo.csv", gerarModeloQuestoesCsv());
    }
  }

  async function lerArquivo(arquivo: File) {
    setNomeArquivo(arquivo.name);
    setSucesso(null);
    setErro(null);

    const texto = await arquivo.text();
    setResultado(
      tipo === "flashcard" ? parseFlashcardsCsv(texto) : parseQuestoesCsv(texto),
    );
  }

  async function confirmarImportacao() {
    if (!resultado || resultado.linhas.length === 0 || !session) return;

    setImportando(true);
    setErro(null);

    try {
      const { criados } =
        tipo === "flashcard"
          ? await importarFlashcards(
              supabase,
              session.user.id,
              resultado.linhas as FlashcardImportado[],
            )
          : await importarQuestoes(
              supabase,
              session.user.id,
              resultado.linhas as QuestaoImportada[],
            );

      setSucesso(criados);
      setResultado(null);
      setNomeArquivo(null);
      if (arquivoRef.current) arquivoRef.current.value = "";
    } catch (e) {
      setErro(
        e instanceof Error
          ? `Não deu para importar. ${e.message}`
          : "Não deu para importar.",
      );
    } finally {
      setImportando(false);
    }
  }

  const temErros = (resultado?.erros.length ?? 0) > 0;
  const prontoParaImportar = !!resultado && resultado.linhas.length > 0 && !temErros;

  return (
    <Tela className={styles.tela}>
      <header className={styles.cabecalho}>
        <Link href="/adicionar" className={styles.voltar} aria-label="Voltar">
          <span aria-hidden="true">←</span>
        </Link>
        <h1 className={styles.titulo}>Importar planilha</h1>
      </header>

      <div className={styles.rolagem}>
        <p className={styles.explicacao}>
          Cadastre várias {tipo === "flashcard" ? "cartas" : "questões"} de uma
          vez, a partir de um CSV exportado do Excel ou do Google Sheets.
          Matéria e tópico que ainda não existirem são criados automaticamente.
        </p>

        <div className={styles.abas} role="tablist" aria-label="Tipo de conteúdo">
          {(["flashcard", "questao"] as const).map((valor) => (
            <button
              key={valor}
              type="button"
              role="tab"
              aria-selected={tipo === valor}
              className={`${styles.aba} ${tipo === valor ? styles.abaAtiva : ""}`}
              onClick={() => trocarTipo(valor)}
            >
              {valor === "flashcard" ? "Flashcards" : "Questões"}
            </button>
          ))}
        </div>

        <button type="button" className={styles.botaoModelo} onClick={baixarModelo}>
          ⭳ Baixar modelo em branco (.csv)
        </button>

        <label className={styles.campoArquivo}>
          <input
            ref={arquivoRef}
            type="file"
            accept=".csv,text/csv"
            className={styles.inputArquivo}
            onChange={(e) => {
              const arquivo = e.target.files?.[0];
              if (arquivo) lerArquivo(arquivo);
            }}
          />
          <span className={styles.campoArquivoTexto}>
            {nomeArquivo ?? "Toque para escolher o arquivo CSV preenchido"}
          </span>
        </label>

        {resultado && (
          <RelatorioDeImportacao
            resultado={resultado}
            tipo={tipo}
            onLimpar={limpar}
          />
        )}

        {erro && (
          <p className={styles.erro} role="alert">
            {erro}
          </p>
        )}

        {sucesso !== null && (
          <p className={styles.sucesso} role="status">
            {sucesso} {tipo === "flashcard" ? "carta(s)" : "questão(ões)"}{" "}
            importada(s). Já aparecem na matéria correspondente.
          </p>
        )}
      </div>

      {prontoParaImportar && (
        <footer className={styles.rodape}>
          <button
            type="button"
            className={styles.confirmar}
            onClick={confirmarImportacao}
            disabled={importando}
          >
            {importando
              ? "Importando…"
              : `Importar ${resultado!.linhas.length} ${tipo === "flashcard" ? "carta(s)" : "questão(ões)"}`}
          </button>
        </footer>
      )}
    </Tela>
  );
}

/**
 * Resumo antes de escrever qualquer coisa no banco.
 *
 * Existe uma regra dura aqui: se houver QUALQUER linha com erro, o botão de
 * importar não aparece — nada é escrito. Um import parcial, que ignora
 * silenciosamente as linhas ruins, deixaria ela achando que tudo entrou
 * quando não entrou. Melhor forçar corrigir a planilha e reenviar.
 */
function RelatorioDeImportacao({
  resultado,
  tipo,
  onLimpar,
}: {
  resultado: ResultadoParse<FlashcardImportado> | ResultadoParse<QuestaoImportada>;
  tipo: Tipo;
  onLimpar: () => void;
}) {
  const temErros = resultado.erros.length > 0;

  return (
    <div className={styles.relatorio}>
      <div className={styles.relatorioLinha}>
        <span className={styles.relatorioNumero}>{resultado.linhas.length}</span>
        <span className={styles.relatorioLabel}>
          {tipo === "flashcard" ? "carta(s) válida(s)" : "questão(ões) válida(s)"}
        </span>
      </div>

      {resultado.materiasNovas.length > 0 && (
        <p className={styles.relatorioNota}>
          Matéria(s) nova(s) a criar: {resultado.materiasNovas.join(", ")}
        </p>
      )}
      {resultado.topicosNovos.length > 0 && (
        <p className={styles.relatorioNota}>
          Tópico(s) novo(s) a criar:{" "}
          {resultado.topicosNovos.map((t) => `${t.topico} (${t.materia})`).join(", ")}
        </p>
      )}

      {temErros && (
        <div className={styles.erros}>
          <p className={styles.errosTitulo}>
            {resultado.erros.length} linha(s) com problema — corrija a
            planilha e envie de novo. Nada foi importado ainda.
          </p>
          <ul className={styles.errosLista} role="list">
            {resultado.erros.map((e: ErroDeLinha) => (
              <li key={e.linha}>
                Linha {e.linha}: {e.motivo}
              </li>
            ))}
          </ul>
        </div>
      )}

      <button type="button" className={styles.trocarArquivo} onClick={onLimpar}>
        Escolher outro arquivo
      </button>
    </div>
  );
}
