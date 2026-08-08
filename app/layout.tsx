import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono, Literata } from "next/font/google";

import "../styles/tokens.css";
import "./globals.css";

import { SessionProvider } from "@/components/SessionProvider";
import { ThemeProvider, themeInitScript } from "@/components/ThemeProvider";

/**
 * next/font baixa a fonte no BUILD e serve do nosso próprio domínio.
 * Não existe request para fonts.googleapis.com em produção, o que remove
 * um round-trip antes do primeiro texto aparecer — importa muito em 4G.
 *
 * `variable` faz o next/font expor a família numa custom property.
 * O globals.css liga essa property nos tokens --ee-font-*.
 */
const archivo = Archivo({
  subsets: ["latin", "latin-ext"],
  variable: "--font-ui",
  display: "swap",
});

const literata = Literata({
  subsets: ["latin", "latin-ext"],
  variable: "--font-read",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tenfer",
  description: "Estudo de enfermagem em blocos curtos: flashcards e quiz.",
};

/**
 * `viewportFit: "cover"` deixa o app usar a área do notch e da barra de
 * gestos; o globals.css devolve o espaço com env(safe-area-inset-bottom).
 * `maximumScale` fica livre de propósito — travar zoom quebra acessibilidade.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF8F4" },
    { media: "(prefers-color-scheme: dark)", color: "#131417" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="pt-BR"
      data-theme="light"
      className={`${archivo.variable} ${literata.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Roda antes do React para não piscar o tema errado. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ThemeProvider>
          <SessionProvider>
            <div className="ee-shell">{children}</div>
          </SessionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
