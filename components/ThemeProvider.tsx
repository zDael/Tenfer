"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "tenfer-theme";

type ThemeContextValue = {
  theme: Theme;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Script que roda ANTES do React, direto no <head>.
 *
 * Sem ele o app pinta claro por um frame e depois troca para escuro —
 * o famoso "flash of wrong theme". Como o React só executa depois que o
 * HTML chega, quem precisa ler o localStorage primeiro é este script
 * síncrono. É a única linha de JS do app que roda fora do React.
 */
export const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem("${STORAGE_KEY}");
    var theme = stored === "light" || stored === "dark"
      ? stored
      : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();
`;

/**
 * O tema não mora em estado do React: mora no atributo data-theme do <html>,
 * escrito pelo script acima antes de o React existir.
 *
 * Duplicar isso num useState criaria duas fontes de verdade que precisam ser
 * sincronizadas — que era o que o efeito antigo fazia, e por isso o React
 * reclamava de render em cascata. Aqui o DOM é a única fonte, e o
 * useSyncExternalStore apenas o observa.
 */
const ouvintes = new Set<() => void>();

function assinarTema(aoMudar: () => void) {
  ouvintes.add(aoMudar);
  return () => {
    ouvintes.delete(aoMudar);
  };
}

function lerTema(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark"
    ? "dark"
    : "light";
}

/** No servidor não há DOM. O script de inicialização corrige no navegador. */
function lerTemaNoServidor(): Theme {
  return "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(assinarTema, lerTema, lerTemaNoServidor);

  const toggleTheme = useCallback(() => {
    const next: Theme = lerTema() === "dark" ? "light" : "dark";

    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Navegador com storage bloqueado: o tema vale só para esta sessão.
    }

    ouvintes.forEach((avisar) => avisar());
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme precisa estar dentro de <ThemeProvider>.");
  }
  return context;
}
