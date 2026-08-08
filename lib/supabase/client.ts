import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";

/**
 * Cliente do Supabase para o NAVEGADOR.
 *
 * `createBrowserClient` vem do pacote @supabase/ssr. Ele é igual ao
 * `createClient` do supabase-js, com uma diferença: guarda a sessão em
 * COOKIE em vez de localStorage. Mesmo num app 100% client-side isso é
 * melhor, porque o cookie é legível pelo servidor caso um dia a gente
 * queira proteger uma rota no servidor — e não precisa reescrever nada.
 *
 * As duas variáveis abaixo precisam do prefixo NEXT_PUBLIC_ para o Next
 * embutir o valor no bundle do navegador. Variável sem esse prefixo só
 * existe no servidor. Isso é seguro: a chave publishable/anon é pública
 * por natureza. Quem protege os dados é o RLS no Postgres, não a chave.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const configurado = Boolean(url && anonKey && !url.includes("SEU-PROJETO"));

  // Sem esta checagem o erro que aparece é "supabaseUrl is required" ou um
  // 404 silencioso no login — difícil de ligar ao .env.local esquecido.
  //
  // Só vale no navegador. Durante o `next build` o Next renderiza os client
  // components uma vez no servidor para gerar o HTML inicial; ali as
  // variáveis podem não existir ainda, e travar o build não ajuda ninguém.
  // Nenhuma chamada de rede acontece nesse render — o getSession() só roda
  // dentro de useEffect, ou seja, no navegador.
  if (typeof window !== "undefined" && !configurado) {
    throw new Error(
      "Supabase não configurado. Copie .env.local.example para .env.local e " +
        "preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY " +
        "com os valores do painel do Supabase (Project Settings > API). " +
        "Depois reinicie o `npm run dev`.",
    );
  }

  // O <Database> vem de database.types.ts, gerado a partir do schema real.
  // Com ele o TypeScript conhece as colunas: `.from("subjects")` já sabe que
  // existe `order_index` e que não existe `order`, e erra no editor em vez de
  // devolver undefined em produção.
  return createBrowserClient<Database>(
    configurado ? url! : "https://placeholder.supabase.co",
    configurado ? anonKey! : "placeholder-anon-key",
  );
}

/**
 * Uma única instância para todo o app.
 *
 * Criar um cliente novo a cada render faria o Supabase abrir vários
 * listeners de auth e refazer o refresh de token em paralelo. Como todo
 * o MVP roda no navegador, um singleton de módulo resolve.
 */
let browserClient: ReturnType<typeof createClient> | undefined;

export function getSupabase() {
  if (!browserClient) {
    browserClient = createClient();
  }
  return browserClient;
}
