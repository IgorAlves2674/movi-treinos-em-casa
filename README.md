# Movi: Treinos em Casa (app)

React Native + Expo (SDK 58, TypeScript, Expo Router). Especificação completa: [`../movi_spec/SPEC.md`](../movi_spec/SPEC.md).

## Rodar

```bash
npm install
npm run web        # teste rápido no navegador
npm start          # Expo (Android/iOS: development build ou Expo Go do SDK 58)
npm run typecheck
npm run lint
npm run check:content   # confere o banco de exercícios (campos, variações, boneco no chão)
npm run check:generator # gera milhares de treinos e confere as regras (equipamento, restrições, tempo)
```

## Configurar o Supabase (login + sincronização)

Sem configurar, o app funciona só com os dados no celular (offline) e sem login.

1. Crie um projeto em supabase.com.
2. **SQL Editor**: rode os arquivos de `supabase/migrations/` na ordem do nome.
3. Copie `.env.example` para `.env.local` e preencha `EXPO_PUBLIC_SUPABASE_URL` e
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Project Settings → API). Nunca use a `service_role`.
4. Login (e-mail e senha, Google, código para recuperar a senha): siga
   [`docs/configurar-login.md`](docs/configurar-login.md).
5. Reinicie o Expo (`npx expo start --clear`).

## Estrutura

```
src/
  app/            rotas (Expo Router): (tabs)/ Início, Treinos, Evolução, Perfil + telas do menu ⋮
  components/     componentes visuais (ui, ícones, menu ⋮, boneco)
  content/        conteúdo do app: banco de exercícios (exercicios.json)
  figure/         motor do boneco: esqueleto 3D, poses, projeção nas vistas
  db/             SQLite local: migrações, tabelas sincronizadas, gravações (repository)
  sync/           login anônimo (AuthProvider) e sincronização (engine + SyncProvider)
  profile/        onboarding (respostas, validação, gravação) e perfil atual (useProfile)
  workout/        gerador de treino (regras da spec 7), treino montado em memória (draft)
  hooks/          useLiveQuery: consulta que se atualiza quando os dados mudam
  i18n/           todos os textos do app (pt-BR)
  theme/          cores, fontes (Inter), espaçamentos
supabase/migrations/  SQL do servidor (tabelas + RLS)
```

## Dados e sincronização (offline-first)

- Tudo é gravado primeiro no SQLite (`src/db/repository.ts`), marcado com `_dirty = 1`.
- O `SyncProvider` envia o que está pendente e baixa o que mudou no servidor: 2 s depois de
  cada gravação, ao abrir o app, quando a internet volta e a cada 5 min.
- Conflitos: vale o `updated_at` mais recente (no app e no gatilho do servidor).
- Exclusão sempre lógica (`deleted_at`).

**Nova tabela de dados do usuário:** migração local em `src/db/migrations.ts` (nova entrada
no fim da lista) + migração SQL em `supabase/migrations/` (copiar o padrão de `body_logs`:
gatilho `movi_before_write`, RLS e políticas) + registro em `src/db/tables.ts`.

## Banco de exercícios e boneco

- Os exercícios ficam em `src/content/exercises/` (campos da spec, seção 5.2), divididos em
  arquivos JSON (`exercicios.json` com os 20 primeiros, `peso_corporal.json`, …) que o
  `index.ts` junta. Cada um traz a animação do boneco: 2 a 4 poses-chave com os ângulos das
  articulações e o ponto preso no chão (convenções em `src/figure/types.ts`: inclui `roll`
  para deitar de lado e `twist` para girar o tronco). Movimentos que não cabem em poses-chave
  (pular corda, escalador, círculos com os braços) são funções em `src/figure/motion.ts`.
- Equipamentos desenhados: colchonete, cadeira (pode mudar de lugar e virar), parede, halteres
  corda, halteres (um em cada mão, só na direita ou um segurado com as duas), barra com
  anilhas, kettlebell, elástico com alças, miniband e barra fixa (alta ou baixa, com apoios).
  Cardio com aparelho (esteira, bicicleta, elíptico) saiu do app em 02/12/2026.
- `npm run check:content` confere ids, variações, equipamentos, vistas e se o boneco não
  atravessa o chão.
- Os arquivos `peso_corporal.json`, `halteres.json`, `barra_kettlebell_elastico.json` e `cardio_equipamento.json` são gerados por `scripts/autoria/*.ts`
  (poses calculadas com cinemática inversa + textos). Edite o script e rode de novo
  (`npx tsx scripts/autoria/halteres.ts`) em vez de mexer no JSON à mão.
- `npx tsx scripts/preview-poses.ts poses.html id1,id2` gera uma página com as poses-chave de
  cada exercício em todas as vistas, para conferir sem abrir o app.
- `scripts/pose-lab.ts` ajuda a calcular ângulos quando mãos e pés precisam ficar presos
  (cinemática inversa), por exemplo na flexão e no afundo.
- Em desenvolvimento: **Perfil → Ver todos os exercícios** mostra o banco com o boneco.
  No navegador, `/boneco-teste?t=0.45&ids=flexao_padrao,afundo` congela a pose e filtra.

## Onboarding (spec seção 4)

- `src/app/onboarding.tsx`: 8 telas, uma pergunta por tela, com barra de progresso.
- Enquanto não houver perfil concluído, as abas redirecionam para o onboarding.
- Nada é gravado antes da última tela. No fim, grava na tabela `profiles` (com a data da
  ciência e do consentimento dos dados de saúde) e o peso informado vira o primeiro registro
  em `body_logs`.
- Em desenvolvimento: **Perfil → Refazer o onboarding** apaga o perfil (exclusão lógica) para
  testar de novo.

## Gerador de treino (spec seção 7)

- **Todo treino é de corpo inteiro** (decisão de 25/11/2026): não há escolha de grupo
  muscular. Cada treino cobre pernas, empurrar, puxar, quadril, core e cardio conforme o
  tempo, com vagas extras sorteadas (ombro, braços, panturrilha…) para variar.
- `src/workout/generator.ts`: funções puras. Filtra por equipamento, nível e restrições;
  sorteia com peso (nível perto do ideal, menos chance para o último treino, para variações
  do mesmo exercício e para músculos que já apareceram); separa em séries e circuito pelo
  objetivo (15 min: sempre circuito); descanso pelo nível (7.4); aquecimento e alongamento
  proporcionais ao tempo (7.5); ajusta ao tempo com número de exercícios, séries e voltas;
  ordena por posição.
- Sem equipamento para puxar, o treino avisa e usa exercícios de lombar (spec 5.3).
- Telas: **Treinos** (escolher a duração do treino avulso) → **Seu treino**
  (`src/app/treino.tsx`: lista, janela de informações e botão trocar). O treino montado fica
  só na memória até a etapa 6.
- Alongamentos: `alongamentos.json`, gerado por `scripts/autoria/alongamentos.ts`.

## Player do treino (etapa 6)

- `src/workout/session.ts`: transforma o treino em passos (exercício → descanso → …),
  grava o treino (`workout_sessions`, com o plano em JSON) e cada série (`set_logs`: alvo,
  repetições, tempo e carga) e calcula os recordes (melhor série maior que a de antes; a
  primeira vez não conta).
- `src/app/player.tsx`: boneco aberto com seletor de vista, cronômetro do treino, contagem
  do descanso (pular, +15 s), exercícios por tempo (iniciar, pausar, aviso para trocar de
  lado), repetições e carga com o alvo preenchido (carga = a última usada), "Pular
  aquecimento/alongamento", vibração no fim das contagens e tela acesa (só no celular).
- `src/app/fim-treino.tsx`: duração, exercícios, séries, recordes e "Como foi?".
- Aba Treinos: histórico dos treinos feitos; o próximo treino evita os exercícios do último.

## Evolução (etapa 7, spec 8.3)

- `src/progress/streak.ts`: sequência de semanas (pelo menos um treino por semana) e de dias.
- `src/progress/stats.ts`: recordes e gráficos por exercício (melhor série de cada treino:
  carga, tempo ou repetições), peso e medidas do dia (um registro por dia; registrar de novo
  atualiza) e o teste mensal (`monthly_tests`, de 28 em 28 dias).
- `src/app/(tabs)/evolucao.tsx`: sequência, teste mensal, peso com gráfico, medidas,
  recordes e gráfico por exercício. `src/components/LineChart.tsx` desenha os gráficos.
- `src/app/registrar-peso.tsx`: peso e medidas opcionais (cintura, quadril, braço).
- `src/app/teste-mensal.tsx`: flexões máximas, agachamentos em 1 min (contagem) e prancha
  até a falha (cronômetro), com comparação com o teste anterior.
- Limites do plano grátis (peso dos últimos 30 dias, só recordes, sem teste mensal) entram
  na etapa 10 (assinatura).

## Plano semanal e progressão (etapa 8, spec 7.1 e 8.1)

- `src/workout/plan.ts`: plano da semana (`weekly_plans`): um treino de corpo inteiro por
  dia de treino do perfil, montado na segunda (ou quando o perfil muda), cada um evitando
  os exercícios dos anteriores. Não fica preso a dias da semana: o "Treino de hoje" é o
  próximo que falta. Também carrega o histórico das séries e prepara o treino
  (`prepareWorkout`) com a progressão.
- `src/workout/progression.ts` (sem banco): sobe um degrau quando bate o topo da faixa em
  todas as séries 2 treinos seguidos (variação mais difícil → carga → série a mais →
  repetições; por tempo: variação ou +5 s), desce quando fica abaixo do mínimo 2 vezes,
  usa a variação em que a pessoa está na família e aplica o "Como foi?" do último treino.
  `npm run check:progression` confere com situações de exemplo.
- Início: semana com os dias treinados, "Treino de hoje" (ou feito / semana completa),
  peso, último recorde batido e aviso do teste mensal.
- A lista do treino mostra o que a progressão mudou (↑/↓) e a carga sugerida, que já vem
  preenchida no player.

## Perfil e Biblioteca (etapa 9, spec seção 3)

- `src/app/(tabs)/perfil.tsx`: resumo do perfil com uma linha por parte (dados, objetivo,
  nível, dias e tempo, restrições, equipamentos, descanso), assinatura (etapa 10) e
  "Excluir conta".
- `src/app/editar-perfil.tsx` + `src/profile/edit.ts`: edita cada parte com as mesmas
  perguntas do onboarding (`src/profile/ProfileForms.tsx`). Mudar o treino refaz o plano
  da semana. Descanso: entre séries, entre exercícios e entre voltas; igual ao padrão do
  nível fica vazio no banco.
- `src/profile/deleteAccount.ts`: apaga o usuário no Supabase (função
  `delete_my_account`, os dados vão junto por `on delete cascade`), apaga tudo no celular
  e recomeça do onboarding. Sem internet não apaga nada e avisa.
- `src/app/biblioteca.tsx` (menu ⋮): todos os exercícios com busca (sem acento), filtro
  por grupo, "Só com meus equipamentos" e a janela de informações.

## Login (etapa 11)

- `src/app/login.tsx`: Google, e-mail e senha, criar conta, código de confirmação e
  "Esqueci minha senha" (código de 6 dígitos por e-mail, sem link).
- `src/sync/authActions.ts`: as ações de login (Google com PKCE via `expo-web-browser`) e
  as mensagens de erro em português. `src/sync/AuthProvider.tsx`: sessão; sem login
  anônimo (uma sessão anônima antiga é encerrada).
- `src/app/_layout.tsx`: rotas protegidas (`Stack.Protected`): sem login, só a tela de login.
- `src/db/localData.ts`: o celular guarda os dados de uma conta por vez. Ao entrar com outra
  conta, ou ao sair, os dados locais são apagados antes de sincronizar.
- Depois do login, o app espera a primeira sincronização antes de decidir entre o
  onboarding e o Início (quem já tem conta não refaz o onboarding).
