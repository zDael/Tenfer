/**
 * Junta as migrations + o seed num arquivo só, para colar de uma vez no
 * SQL Editor do Supabase em vez de três vezes na ordem certa.
 *
 * Não é um passo de build: é conveniência para o setup inicial. A fonte da
 * verdade continua sendo os arquivos em supabase/migrations e supabase/seed.sql,
 * então não existe risco de as duas versões divergirem.
 *
 *   npm run db:bundle
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const pastaMigrations = join(raiz, "supabase", "migrations");

const arquivos = [
  ...readdirSync(pastaMigrations)
    .filter((nome) => nome.endsWith(".sql"))
    .sort()
    .map((nome) => join(pastaMigrations, nome)),
  join(raiz, "supabase", "seed.sql"),
];

const partes = arquivos.map((caminho) => {
  const nome = caminho.slice(raiz.length + 1).replaceAll("\\", "/");
  return [
    "-- " + "=".repeat(72),
    `-- ${nome}`,
    "-- " + "=".repeat(72),
    "",
    readFileSync(caminho, "utf8").trimEnd(),
    "",
  ].join("\n");
});

const destino = join(raiz, "supabase", "_bundle.sql");
writeFileSync(destino, partes.join("\n\n"), "utf8");

console.log(`Gerado: supabase/_bundle.sql (${arquivos.length} arquivos)`);
console.log("Abra o arquivo, copie tudo e cole no SQL Editor do Supabase.");
