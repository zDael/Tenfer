"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/SessionProvider";
import { ScreenLoader } from "@/components/ScreenLoader";

/**
 * Rota protegida, versão client-side.
 *
 * IMPORTANTE, e é o conceito que mais confunde quem vem do Firebase:
 * este componente é CONFORTO, não segurança. Ele só evita que a tela
 * apareça vazia para quem não está logada. Quem de fato impede alguém de
 * ler dados dos outros é o RLS no Postgres — a regra roda no banco, e o
 * navegador não tem como burlar. Se este arquivo fosse deletado, ninguém
 * passaria a ver dados alheios; só veriam telas vazias.
 *
 * `router.replace` (e não `push`) porque a tela protegida não deve ficar
 * no histórico: o botão voltar não pode devolver para cá depois do logout.
 */
export function AuthGuard({ children }: { children: ReactNode }) {
  const { session, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !session) {
      router.replace("/login");
    }
  }, [loading, session, router]);

  if (loading || !session) {
    return <ScreenLoader />;
  }

  return <>{children}</>;
}
