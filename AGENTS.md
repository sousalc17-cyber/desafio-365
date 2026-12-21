# Contexto do projeto — Desafio 365

Arquivo de contexto para sessões futuras do OpenCode. Leia antes de propor ou implementar qualquer coisa.

## Conceito

O **Desafio 365** é uma plataforma gamificada: um jogo de guardar dinheiro. A pessoa escolhe valores de uma lista (modo 365, de R$ 1 a R$ 365; ou Desafio 30, de R$ 1 a R$ 30, porta de entrada) e "risca" cada valor que decidiu guardar. A gamificação é pilar do produto desde o primeiro protótipo, não enfeite para depois.

## Ordem flexível dos valores

A grade é uma **lista de valores, não um calendário**. A pessoa pode riscar qualquer valor livre, em qualquer ordem, e mais de um no mesmo dia. O valor sugerido do dia é só uma recomendação — nunca uma trava. Desmarcar é permitido somente no mesmo dia do risco.

## Gamificação que motiva sem punir

- Progresso nunca é apagado, XP nunca cai, conquista nunca religa, missão que expira não gera dívida.
- Nada de ranking, grupo, temporadas, avatar ou moeda virtual no protótipo.
- Congelamento de sequência é automático, com aviso gentil; o recorde pessoal é sempre preservado.
- Missão semanal expira sem penalidade.
- Botão "pouco" não cria dívida: a diferença se redistribui na média dos dias seguintes.
- Regra anti-desistência: quando a média diária restante passa de 2,5× a mediana dos valores já riscados, o app oferece ajuste de meta ou de prazo, deixando claro que nada do que já foi guardado muda.
- Linguagem, glossário proibido, microcopy aprovada e checklist de textos estão no `README.md`. Em dúvida, vale o README.

## Monetização decidida

- **Principal (o jogo) gratuito.**
- **Anúncio leve**, não intrusivo.
- **Premium somente com evidência** de que faz sentido para as pessoas.
- No protótipo não há anúncio real, cobrança ou paywall.

## O que o app não é

O Desafio 365 **não guarda, não movimenta e não intermedia dinheiro**. É um jogo de acompanhamento: o dinheiro fica na conta da própria pessoa. Nenhum texto pode prometer rendimento, sugerir que o app guarda o dinheiro ou culpar quem não depositou.

## Decisões aprovadas (fase 0/1)

1. Modo menor **Desafio 30** (R$ 1 a R$ 30, total R$ 465) como porta de entrada; modo 100 fica para depois.
2. Mostrar "X de 365 valores" e o valor guardado, sem destacar o total de R$ 66.795.
3. Calendário de pagamento: a pessoa informa um ou dois dias fixos do mês em que recebe.
4. "Pouco" não cria dívida; a diferença se redistribui na média dos dias seguintes.
5. Desmarcar só no mesmo dia; riscar valor de qualquer casa.
6. Congelamento de sequência automático, com aviso gentil, sem perguntar na hora.
7. Regra anti-desistência acionada quando a média restante passa de 2,5× a mediana dos valores já riscados.
8. Grade rolável no celular, com confirmação em bottom sheet, sem paginação.
9. Apelido opcional no card de compartilhar, salvo localmente, sem login.
10. Exportar e importar backup em JSON desde o protótipo.
11. Publicação no Cloudflare Pages. D1/SQLite só quando houver backend; Supabase só como evolução pós-produção.

## Regras de trabalho

- **Uma tarefa (issue) por vez**; não avançar para a próxima sem aprovação.
- **Testar antes de avançar**: lógica de domínio com testes automatizados (Vitest) antes das telas; mostrar a saída dos comandos.
- **Parar ao fim de cada tarefa** e esperar aprovação antes do commit e do push.
- **Commit em português, referenciando a issue**, ex.: `chore: estrutura inicial e contexto do projeto (#2)`.
- **Nenhuma dependência nova sem explicar antes** a finalidade, o motivo da escolha e a alternativa sem ela. Se a estrutura exigir, parar e perguntar antes de instalar.
- Escopo fechado por issue: não implementar nada além do que a issue pede.
- Sempre que criar ou alterar texto de tela, conferir o glossário e o checklist do `README.md`.

## Stack e comandos

Vite + TypeScript strict + CSS puro + Vitest (ambiente `node`). Sem framework de UI, sem backend.

- `npm run dev` — servidor local (exposto na rede para testar no celular)
- `npm test` — testes uma vez
- `npm run test:watch` — testes em observação
- `npm run build` — confere tipos e gera `dist/`
- `npm run preview` — serve `dist/`

## Mapa do repositório

- `README.md` — tom de voz, glossário, microcopy, conquistas, decisões, stack e comandos (fonte de verdade de texto).
- `AGENTS.md` — este contexto.
- `index.html`, `src/main.ts`, `src/styles/` — shell do app e tokens visuais.
- `src/domain/` — lógica pura do desafio e da gamificação, sem DOM, com testes colocados ao lado (`*.test.ts`).
- `src/state/` — estado único, selectors, persistência local e backup em JSON, seed de demonstração.
- `src/ui/` — telas do protótipo (configuração inicial na issue #10), componentes e geração da imagem de compartilhar.
- `public/` — manifest e ícones.

Estado atual: issues #1 a #10 concluídas — documento de tom, esqueleto, núcleo do desafio, sugestão do dia, média restante com regra anti-desistência, sequência com recorde e congelamento, conquistas/medalhas, níveis e missão semanal em `src/domain/` (`types.ts`, `dates.ts`, `money.ts`, `grid.ts`, `progress.ts`, `suggestion.ts`, `resilience.ts`, `streak.ts`, `achievements.ts`, `level.ts`, `mission.ts`, com testes ao lado), a persistência local e o backup em JSON em `src/state/` (`state.ts`, `validation.ts`, `persistence.ts`, `backup.ts`, `setup.ts`, com testes ao lado) e a primeira tela em `src/ui/` (`fluxoInicial.ts`, `app.ts`, com testes ao lado, estilos em `src/styles/screens.css`): configuração inicial em uma tela, confirmação com a sugestão do dia, aviso de dado corrompido com começar do zero somente após confirmação e aviso de armazenamento indisponível. Próximas issues: #11 em diante (tela inicial de progresso, grade, depósito, compartilhar e publicação).
