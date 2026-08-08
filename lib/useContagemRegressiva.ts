"use client";

import { useEffect, useState } from "react";

/**
 * Contagem regressiva de uma sessão inteira.
 *
 * Guardamos o INSTANTE em que o tempo acaba, não os segundos restantes.
 * Se guardássemos o contador e subtraíssemos 1 a cada tique, o relógio
 * atrasaria: o navegador estrangula timers em aba de fundo, e ela vai trocar
 * de app no meio do quiz. Com um instante fixo, voltar para a aba mostra o
 * tempo real, não o tempo que os tiques conseguiram contar.
 *
 * Tica a cada 250ms para o segundo virar quase junto com o relógio dela.
 */
export function useContagemRegressiva(
  duracaoEmSegundos: number,
  ativo: boolean,
): number {
  const [restante, setRestante] = useState(duracaoEmSegundos);

  useEffect(() => {
    if (!ativo) return;

    const instanteFinal = Date.now() + duracaoEmSegundos * 1000;

    const atualizar = () => {
      const segundos = Math.max(
        0,
        Math.ceil((instanteFinal - Date.now()) / 1000),
      );
      setRestante(segundos);
      return segundos;
    };

    atualizar();
    const intervalo = setInterval(() => {
      if (atualizar() === 0) clearInterval(intervalo);
    }, 250);

    return () => clearInterval(intervalo);
  }, [duracaoEmSegundos, ativo]);

  return restante;
}

/** 754 -> "12:34". Sempre dois dígitos, para o número não dançar na tela. */
export function formatarTempo(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  return `${String(minutos).padStart(2, "0")}:${String(resto).padStart(2, "0")}`;
}
