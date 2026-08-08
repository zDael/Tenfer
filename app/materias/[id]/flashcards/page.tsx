"use client";

import { useParams } from "next/navigation";
import { EmConstrucao } from "@/components/EmConstrucao";

export default function FlashcardsPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <EmConstrucao
      titulo="Flashcards"
      etapa="etapa 5"
      voltarPara={`/materias/${id}`}
    />
  );
}
