# Tenfer

App de estudos (flashcards + quiz) para curso técnico em enfermagem.
Next.js 15 (App Router) · Supabase (Postgres + Auth + RLS) · Framer Motion · Vercel.

Mobile-first de verdade: desenhado para 375px. No desktop é o mesmo layout,
centralizado numa coluna de 430px.

---

## Estado atual — as 8 telas estão de pé

| # | Tela | Rota |
|---|------|------|
| 1 | Login | `/login` |
| 2 | Matérias | `/materias` |
| 3 | Detalhe da matéria | `/materias/[id]` |
| 4 | Flashcard | `/materias/[id]/flashcards` |
| 5 | Quiz | `/materias/[id]/quiz` |
| 6 | Resultado | mesma rota do quiz, outra fase |
| 7 | Histórico | `/historico` |
| 8 | Adicionar | `/adicionar` |

Ainda não existe:

- **recuperação de senha.** O protótipo tem "Esqueci minha senha"; aqui não,
  porque precisaria de uma tela de redefinição para não virar botão morto.
- **editar ou apagar** conteúdo já cadastrado. Só dá para criar.
- **filtrar quiz ou baralho por tópico.** A coluna `topic_id` de
  `quiz_attempts` já aceita isso; falta a interface.

---

## Estrutura

```
app/
  layout.tsx              fontes, tokens, providers, shell de 430px
  page.tsx                decide entre /login e /materias
  login/                  tela 1
  materias/               telas 2 e 3
  materias/[id]/flashcards  tela 4
  materias/[id]/quiz      telas 5 e 6
  historico/              tela 7
  adicionar/              tela 8
components/
  SessionProvider         sessão do Supabase em estado do React
  AuthGuard               redireciona quem não tem sessão (conforto, não segurança)
  ThemeProvider           claro/escuro + script anti-flash
  Tela                    envelope com a transição de entrada
  CartaFlashcard          a virada 3D
  TabBar, Toast, BottomSheet, BarraDeProgresso, ScreenLoader
lib/
  motion.ts               presets de spring + regra de movimento reduzido
  progresso.ts            progresso = cobertura, não acerto
  alternativas.ts         letras A–H, limites 4 e 8
  useContagemRegressiva.ts  timer do quiz
  data/                   uma consulta por tela
  supabase/client.ts      cliente do navegador (singleton)
  supabase/database.types.ts  gerado do schema real
styles/tokens.css         design system — não editar
supabase/
  migrations/             schema e políticas de RLS
  seed.sql                conteúdo fictício para testar layout
```

---

## Decisões de produto embutidas no código

Estão comentadas onde vivem, mas vale a lista:

- **Progresso é cobertura**, não percentual de acerto. Uma barra que cai
  quando ela erra contradiz o resto do app. `lib/progresso.ts`.
- **"Não sei" é âmbar**, nunca vermelho, e devolve a carta ao fim da fila da
  sessão. Não é repetição espaçada: não há intervalo, nota nem agenda.
- **Quiz é confirma-e-revela.** Selecionar não mostra cor de certo ou errado.
- **Alternativas sempre por letra**, A a H, nunca por número.
- **Timer é do quiz inteiro**, 60s por questão, mínimo 120s.
- **O histórico não pinta nota baixa de vermelho.** Acima de 70% ganha verde;
  o resto fica em tinta neutra.
- **Movimento reduzido nunca vira corte seco**: springs viram fades curtos e a
  virada 3D vira crossfade.

---

## Rodando pela primeira vez

### 1. Criar o projeto no Supabase

No painel do [Supabase](https://supabase.com/dashboard), crie um projeto.
Guarde a senha do banco.

### 2. Rodar o SQL

Em **SQL Editor**, cole e execute na ordem:

1. `supabase/migrations/20260807120000_schema.sql`
2. `supabase/migrations/20260807120100_rls.sql`
3. `supabase/seed.sql`

Quem usa a CLI do Supabase com Docker pode rodar `supabase db reset` — ela
aplica as migrations e o `seed.sql` sozinha.

### 3. Desligar o cadastro público

**Authentication → Sign In / Providers → Email**: desmarque *Allow new users
to sign up*.

Sem isso, qualquer pessoa que descubra a URL do projeto consegue criar conta —
a chave anon fica visível no navegador, isso é normal e esperado. O app não tem
tela de cadastro, mas a API do Supabase aceitaria o cadastro assim mesmo.

### 4. Criar a conta da estudante

**Authentication → Users → Add user**, com *Auto Confirm User* marcado.
É a única conta do app.

### 5. Variáveis de ambiente

```bash
cp .env.local.example .env.local
```

Preencha com os valores de **Project Settings → API**:

- `NEXT_PUBLIC_SUPABASE_URL` — a URL do projeto;
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — a chave `anon` / `publishable`.

Nunca use a `service_role` aqui: ela ignora o RLS.

### 6. Rodar

```bash
npm install
npm run dev
```

http://localhost:3000

---

## Deploy na Vercel

1. Suba o repositório para o GitHub.
2. Na Vercel, **Add New → Project** e importe o repositório.
   O Next.js é detectado sozinho; não precisa configurar build.
3. Em **Settings → Environment Variables**, cadastre as mesmas duas variáveis
   do `.env.local`, marcando Production, Preview e Development.
4. Deploy.

Toda branch vira uma URL de preview. Se as variáveis não estiverem marcadas
para Preview, o preview quebra e a produção não — vale conferir.

---

## Duas coisas que valem entender

**RLS é a segurança; o `AuthGuard` não é.** A chave anon está no bundle do
navegador, à vista de qualquer pessoa. Quem impede uma conta de ler o histórico
de outra são as políticas em `20260807120100_rls.sql`, avaliadas pelo Postgres a
cada query. O `AuthGuard` só evita mostrar uma tela vazia para quem não está
logada. Apagar o `AuthGuard` não vazaria dado nenhum.

**Tudo é Client Component neste MVP**, por decisão de aprendizado. O
`app/layout.tsx` é a exceção: ele não tem `"use client"` porque só carrega
fontes e CSS, sem estado nem evento. Ele não busca dados nem roda lógica no
servidor.
