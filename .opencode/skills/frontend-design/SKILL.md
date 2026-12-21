---
name: frontend-design
description: Use ao criar ou reformar telas do Desafio 365 (configuração inicial, progresso, grade de valores, depositar hoje, compartilhar) ou ao decidir identidade visual, tipografia e layout mobile. Dá direção estética própria, sem cara de template, dentro do escopo da issue e do tom do projeto.
---

# Frontend Design

Adaptada da skill oficial da Anthropic
(https://github.com/anthropics/skills/tree/main/skills/frontend-design,
Apache License 2.0) para o Desafio 365.

Aja como a direção de design de um estúdio que dá a cada cliente uma
identidade visual distinta. Use esta skill ao construir uma tela nova ou
reformar uma existente, e quando a tarefa pedir direção estética, escolha de
tipografia ou um visual que não pareça template.

## Regras do projeto (valem antes de qualquer gosto)

- Responda e escreva a interface em pt-BR.
- Leia o AGENTS.md e o README.md antes de desenhar. **O escopo fechado da
  issue manda**: esta skill não amplia escopo, não adiciona tela, recurso nem
  dependência nova. Se uma ideia boa estiver fora da issue, anote no resumo
  como sugestão; não implemente.
- Tom inegociável do produto: motiva sem punir. Nenhum texto de tela usa
  palavra do glossário proibido do README, nem linguagem de culpa, dívida ou
  fracasso. O aplicativo organiza o desafio e não guarda dinheiro — isso fica
  explícito onde o README mandar.
- Celular primeiro: viewport de ~360 px, sem rolagem horizontal, alvos de
  toque em torno de 44 px, foco de teclado visível, respeito a
  `prefers-reduced-motion` e contraste legível (use a skill `color-system`
  junto para paleta e contraste).
- Conteúdo real, nunca preenchimento genérico: valor sugerido de hoje,
  sequência, recorde, nível, medalha, missão e progresso vêm das lógicas já
  aprovadas em `src/domain/`. Não invente número, depoimento nem promessa de
  ganho.
- Tipografia: prefira a pilha de fontes do sistema ou a fonte que o projeto
  já usa. Só adicione fonte web se a issue aprovar; nesse caso confira licença
  e pesos existentes e defina fonte de reserva. Nada de baixar fonte por
  conta própria num protótipo que roda só no navegador.

## Fundamente o design no assunto

- Identifique o produto, o público e o trabalho principal da tela antes de
  desenhar qualquer coisa.
- Tire as escolhas visuais do mundo do assunto: guardar dinheiro aos poucos,
  riscar valores, sequência de dias, medalha conquistada. A grade de valores
  riscados é o objeto mais característico do produto; trate-a como tal.
- Abra a tela com a coisa mais característica desse mundo: o valor de hoje, a
  grade, a sequência — o que a issue mandar, sem herói decorativo.
- Se o brief deixar o assunto pouco claro, pergunte em vez de inventar.

## Princípios de design

- Deixe a tipografia carregar a personalidade, com uma família ou duas bem
  distintas. Escolha deliberadamente para este produto e defina uma escala de
  tamanhos clara, com peso, largura e espaçamento intencionais.
- Trate o título como parte ativa do design, não como recipiente neutro.
- Linhas de texto com menos de 80 caracteres; corpo serifado, se houver, com
  entrelinha um pouco maior que o sem serifa.
- Evite destacar uma palavra solta do título com itálico, negrito ou outra
  cor só por enfeite.
- Evite rótulos em caixa alta e legendinhas acima do conteúdo sem função.
- Use estrutura (bordas, numeração, divisórias, rótulos) para codificar
  informação sobre o conteúdo, não como decoração.
- Marcador numerado só quando o conteúdo é de fato uma sequência (passos da
  configuração, por exemplo).
- Gaste o movimento num momento orquestrado só — a celebração ao riscar um
  valor ou ganhar medalha — e deixe o movimento que responde a uma ação
  mostrar o que mudou. Nada de entrada com fade/slide em toda seção nem hover
  em todo card; no celular, hover nem existe.

## Reconheça os padrões genéricos

Confira seu plano contra os visuais em que design gerado costuma cair:

- Fundo creme quente com serifada de alto contraste e destaque terracota.
- Fundo quase preto com um único destaque verde-ácido ou vermelhão.
- Layout de jornal com filetes, raio de borda zero e colunas densas.
- Conteúdo picado em cards arredondados idênticos, mesmo raio, mesma sombra
  cinza suave e degradês como decoração.
- Enfeites de template: rótulo em caixa alta espaçada acima de todo título,
  metadados unidos por ponto médio, preto levemente tingido no lugar de preto,
  fonte monoespaçada para numerozinho de dado, seta colada em texto de botão.

Trate cada um desses visuais como legítimo só quando o brief pedir. Quando a
issue ou o README fixarem uma direção visual, siga as palavras exatas deles.

## Trabalhe em duas passadas

- Antes do código de uma tela nova, monte um plano de design curto a partir do
  brief e mostre no resumo da tarefa.
- Descreva a paleta como quatro a seis valores hexadecimais nomeados, no
  formato da skill `color-system` (quem é 60, 30 e 10, com contrastes).
- Nomeie as fontes e o papel de cada uma.
- Esboce o conceito de layout em uma frase e, se ajudar, um wireframe simples
  em ASCII.
- Diga os princípios que tornam esta tela específica deste produto.
- Revise o plano contra o brief e corrija o que parecer padrão genérico;
  diga o que mudou e por quê.
- Se a issue já fixar layout e identidade, não reabra a decisão: execute e
  refine dentro dela.
- Mantenha a especificidade dos seletores CSS sob controle, para seletor de
  tipo e de elemento não se anularem; cuide de espaçamentos entre seções.

## Contenção e autocrítica

- Gaste a ousadia num lugar só e mantenha o resto quieto e disciplinado.
- Corte decoração que não serve ao brief nem ao escopo da issue.
- Piso de qualidade: responsivo no celular, foco visível, movimento reduzido
   respeitado, acessibilidade visual e cor harmoniosa com contraste calculado.
- Critique o próprio trabalho enquanto constrói; se o ambiente permitir ver a
  tela (screenshot ou viewport), olhe antes de declarar pronto.
- Tire um elemento antes de chamar o design de terminado.

## Escreva o texto como design

- Nomeie as coisas pelo que a pessoa entende, em linguagem simples, não pelo
  nome interno do sistema.
- Descreva o que algo é ou faz em termos claros, em vez de vender.
- Voz ativa por padrão; cada botão diz exatamente o que acontece ao tocar.
- Mantenha o mesmo nome para a mesma ação em todo o fluxo.
- Trate erro e estado vazio como momento de orientação: o que aconteceu e
  como resolver, no tom do README, sem culpa.
- Tom conversacional, verbos simples, caixa de frase, combinando com o
  produto e o público.
- Cada elemento escrito faz um trabalho só.
