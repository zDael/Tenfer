"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/SessionProvider";
import { ScreenLoader } from "@/components/ScreenLoader";

/**
 * Porta de entrada: manda para as matérias se já houver sessão, senão
 * para o login. Só decide depois que o SessionProvider terminou de ler
 * o cookie (`loading`), senão sempre cairia no login.
 */
export default function IndexPage() {
  const { session, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(session ? "/materias" : "/login");
  }, [loading, session, router]);

  return <ScreenLoader />;
}
