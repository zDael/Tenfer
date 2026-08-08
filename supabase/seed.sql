-- ===========================================================================
-- Tenfer — 03. Seed FICTÍCIO
-- ===========================================================================
-- Nada aqui é conteúdo clínico. Nenhuma questão, flashcard ou explicação
-- descreve procedimento, dose, sinal ou conduta de enfermagem de verdade.
-- Conteúdo clínico errado num app de estudo de saúde é pior que app vazio —
-- o material real entra pela tela "Adicionar conteúdo".
--
-- O que este seed existe para testar:
--   * matéria com nome curto e com nome longo;
--   * questão com 4 alternativas e questão com 8 (os extremos permitidos);
--   * enunciado, alternativa e explicação propositalmente longos, para ver
--     a quebra de linha em 375px antes de a usuária ver;
--   * flashcard com verso longo, que é o pior caso da virada 3D.
--
-- Ids fixos + `on conflict do nothing` = pode rodar de novo sem duplicar.
-- `created_by` fica null: o seed roda antes de existir qualquer conta.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Matérias
-- ---------------------------------------------------------------------------
insert into public.subjects (id, name, order_index) values
  ('11111111-1111-4111-8111-000000000001', 'Matéria de exemplo A', 1),
  ('11111111-1111-4111-8111-000000000002', 'Matéria de exemplo B', 2),
  ('11111111-1111-4111-8111-000000000003',
   'Matéria de exemplo C com um nome bem mais longo que o normal, só para testar quebra de linha no card',
   3)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Tópicos
-- ---------------------------------------------------------------------------
insert into public.topics (id, subject_id, name, order_index) values
  ('22222222-2222-4222-8222-000000000001',
   '11111111-1111-4111-8111-000000000001', 'Tópico de exemplo 1', 1),
  ('22222222-2222-4222-8222-000000000002',
   '11111111-1111-4111-8111-000000000001', 'Tópico de exemplo 2', 2),
  ('22222222-2222-4222-8222-000000000003',
   '11111111-1111-4111-8111-000000000002', 'Tópico de exemplo 3', 1),
  ('22222222-2222-4222-8222-000000000004',
   '11111111-1111-4111-8111-000000000003',
   'Tópico de exemplo 4 com título longo para testar o layout da lista de tópicos em tela estreita',
   1)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Questões
-- ---------------------------------------------------------------------------

-- Caso base: 4 alternativas curtas.
insert into public.questions
  (id, topic_id, statement, options, correct_index, explanation)
values
  ('33333333-3333-4333-8333-000000000001',
   '22222222-2222-4222-8222-000000000001',
   'Enunciado de exemplo 1: qual das opções abaixo é a alternativa marcada como correta neste seed fictício?',
   '["Alternativa de exemplo A", "Alternativa de exemplo B", "Alternativa de exemplo C", "Alternativa de exemplo D"]'::jsonb,
   1,
   'Explicação de exemplo: a alternativa B foi definida como correta apenas para testar a tela de resultado. Este texto não tem conteúdo real.')
on conflict (id) do nothing;

-- Caso limite superior: 8 alternativas (o máximo permitido pelo check).
insert into public.questions
  (id, topic_id, statement, options, correct_index, explanation)
values
  ('33333333-3333-4333-8333-000000000002',
   '22222222-2222-4222-8222-000000000001',
   'Enunciado de exemplo 2: esta questão tem oito alternativas para testar a lista de A até H.',
   '["Alternativa de exemplo A", "Alternativa de exemplo B", "Alternativa de exemplo C", "Alternativa de exemplo D", "Alternativa de exemplo E", "Alternativa de exemplo F", "Alternativa de exemplo G", "Alternativa de exemplo H"]'::jsonb,
   7,
   'Explicação de exemplo: a correta é a última (H), de propósito, para verificar se a rolagem chega até o fim da lista.')
on conflict (id) do nothing;

-- Pior caso de layout: enunciado, alternativas e explicação longos.
insert into public.questions
  (id, topic_id, statement, options, correct_index, explanation)
values
  ('33333333-3333-4333-8333-000000000003',
   '22222222-2222-4222-8222-000000000002',
   'Enunciado de exemplo 3, propositalmente longo para forçar a quebra de layout em uma tela de 375 pixels de largura: este texto continua por várias linhas sem dizer absolutamente nada de útil, apenas ocupando espaço suficiente para que a área de rolagem apareça, o cabeçalho fique fixo e as alternativas sejam empurradas para baixo da dobra, que é exatamente a situação que precisa ser vista antes de qualquer conteúdo verdadeiro entrar no aplicativo.',
   '["Alternativa de exemplo A, curta.", "Alternativa de exemplo B, também curta.", "Alternativa de exemplo C, esta aqui é bem mais longa que as outras e ocupa três ou quatro linhas na tela do celular, o que serve para conferir se o círculo com a letra continua alinhado ao topo do texto em vez de ficar centralizado verticalmente e desalinhado.", "Alternativa de exemplo D, de tamanho médio, só para variar."]'::jsonb,
   2,
   'Explicação de exemplo, longa de propósito: o objetivo deste parágrafo é ocupar bastante espaço vertical logo abaixo da alternativa marcada, para verificar se o bloco de explicação inline aparece sem empurrar o botão de continuar para fora da zona do polegar, e se a rolagem acompanha a revelação em vez de deixar a resposta escondida acima da área visível.')
on conflict (id) do nothing;

insert into public.questions
  (id, topic_id, statement, options, correct_index, explanation)
values
  ('33333333-3333-4333-8333-000000000004',
   '22222222-2222-4222-8222-000000000003',
   'Enunciado de exemplo 4: questão curta, de outra matéria, para testar o histórico com mais de uma origem.',
   '["Alternativa de exemplo A", "Alternativa de exemplo B", "Alternativa de exemplo C", "Alternativa de exemplo D", "Alternativa de exemplo E"]'::jsonb,
   0,
   'Explicação de exemplo: sem conteúdo real.')
on conflict (id) do nothing;

-- Sem explicação: a tela de resultado precisa aguentar `explanation` null.
insert into public.questions
  (id, topic_id, statement, options, correct_index, explanation)
values
  ('33333333-3333-4333-8333-000000000005',
   '22222222-2222-4222-8222-000000000004',
   'Enunciado de exemplo 5: esta questão não tem explicação cadastrada.',
   '["Alternativa de exemplo A", "Alternativa de exemplo B", "Alternativa de exemplo C", "Alternativa de exemplo D"]'::jsonb,
   3,
   null)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Flashcards
-- ---------------------------------------------------------------------------
insert into public.flashcards (id, topic_id, front, back) values
  ('44444444-4444-4444-8444-000000000001',
   '22222222-2222-4222-8222-000000000001',
   'Frente de exemplo 1',
   'Verso de exemplo 1.'),

  ('44444444-4444-4444-8444-000000000002',
   '22222222-2222-4222-8222-000000000001',
   'Frente de exemplo 2, com uma pergunta um pouco mais comprida escrita aqui',
   'Verso de exemplo 2, de tamanho médio, com duas frases. A segunda frase existe só para dar altura ao verso.'),

  -- Pior caso da virada 3D: frente curta, verso muito longo. As duas faces
  -- dividem a mesma altura de contêiner, então este é o card que decide o
  -- tamanho mínimo da carta.
  ('44444444-4444-4444-8444-000000000003',
   '22222222-2222-4222-8222-000000000002',
   'Frente de exemplo 3',
   'Verso de exemplo 3, propositalmente muito longo: este texto existe apenas para testar o que acontece quando o conteúdo do verso é várias vezes maior que o da frente, situação em que a carta precisa ou crescer, ou rolar internamente, sem que a virada em três dimensões perca a perspectiva ou revele a face de trás espelhada. Se o layout aguentar este parágrafo em uma tela de 375 pixels, aguenta qualquer resumo real que venha do caderno.'),

  ('44444444-4444-4444-8444-000000000004',
   '22222222-2222-4222-8222-000000000003',
   'Frente de exemplo 4',
   'Verso de exemplo 4.'),

  ('44444444-4444-4444-8444-000000000005',
   '22222222-2222-4222-8222-000000000004',
   'Frente de exemplo 5, de outra matéria',
   'Verso de exemplo 5.')
on conflict (id) do nothing;
