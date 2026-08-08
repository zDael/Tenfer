"use client";

import { useParams } from "next/navigation";
import { EmConstrucao } from "@/components/EmConstrucao";

export default function QuizPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <EmConstrucao titulo="Quiz" etapa="etapa 6" voltarPara={`/materias/${id}`} />
  );
}
