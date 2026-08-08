"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";

type SessionContextValue = {
  supabase: SupabaseClient;
  session: Session | null;
  /** true enquanto ainda não sabemos se existe sessão salva. */
  loading: boolean;
};

const SessionContext = createContext<SessionContextValue | null>(null);

/**
 * Mantém a sessão do Supabase em estado do React.
 *
 * Fluxo:
 * 1. `getSession()` lê o cookie que já está no navegador (rápido, sem rede).
 * 2. `onAuthStateChange` avisa a cada login, logout ou refresh de token.
 *
 * O `loading` existe para não piscar a tela de login enquanto o passo 1
 * ainda não respondeu — sem ele, quem já está logada veria o login por um
 * instante a cada F5.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const supabase = getSupabase();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const value = useMemo(
    () => ({ supabase, session, loading }),
    [supabase, session, loading],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession precisa estar dentro de <SessionProvider>.");
  }
  return context;
}
