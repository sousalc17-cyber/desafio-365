---
name: color-system
description: Use ao criar, alterar ou revisar qualquer tela do Desafio 365 e sempre que escolher ou auditar paleta, cor de botão ou CTA, destaque, medalha, progresso ou texto sobre cor. Aplica a regra 60-30-10 com checagem de contraste mínimo de 4,5:1 para texto normal.
---

# Color System — Regra 60-30-10

Skill local de Lucas, registrada em 2026-12-12 a partir de reel de Daniel
Machado (@falandocomdaniel) e documentada em palavras próprias para reuso.
Adaptada para as telas do Desafio 365.

## A regra

- **60% cor principal**: fundo e superfícies. Neutra, calma, organiza a tela.
- **30% cor secundária**: apoio, estrutura, texto forte, cards, navegação.
- **10% cor de impacto/destaque**: aparece menos e por isso manda. Só onde
  pede ação: botão principal, selo, número herói, palavra-chave, CTA.
- Duas cores deixam a tela em ordem; a terceira, em 10%, é a que faz a pessoa
  agir. Se o destaque aparece em tudo, ele deixa de ser destaque.
- Proporção é de área percebida na tela, não de quantidade de elementos.

## Contraste é parte da regra

- Texto sobre a cor de impacto precisa de contraste mínimo legível
  (referência prática: 4,5:1 para texto normal).
- Nunca assumir texto branco sobre destaque claro/saturado; testar a
  combinação e, se reprovar, usar a cor principal ou secundária escura como
  texto sobre o destaque.
- Nunca escrever com a cor de impacto sobre fundo claro se o contraste for
  baixo; impacto é para preencher botão/selo, não para texto fino.
- Não empilhar destaque sobre secundária escura sem checar contraste.
- Calcule o contraste das combinações que você usar e declare os valores no
  resumo da tarefa sempre que mexer em cor. Não declare "contraste ok" sem
  número.

Exemplos de paletas com o contraste anotado:

1. Dark: principal `#12141C`, secundária `#C9CED6`, impacto coral `#FF6B4A`;
   texto sobre o coral deve ser o escuro principal, não branco.
2. Claro esportivo: principal `#ECEAE7`, secundária azul `#1B3A6B`, impacto
   amarelo `#F5C518`; texto sobre o amarelo deve ser o azul; amarelo como
   texto sobre o fundo claro reprova.
3. Clássico: principal `#F2EFE8`, secundária marrom `#4A3326`, impacto índigo
   `#3D5AFE`; branco sobre o índigo passa; índigo sobre o marrom reprova.

## Aplicação no Desafio 365

- **Respeite a paleta já definida no projeto** (AGENTS.md, README ou CSS
  existente). Esta skill não troca a identidade visual por conta própria. Se
  nenhuma paleta estiver definida, proponha um trio 60-30-10 com os contrastes
  calculados e apresente para aprovação antes de espalhar pelas telas.
- 60% fundo e superfícies calmas; 30% texto, estrutura, cards e navegação;
  10% impacto só no botão principal da tela, no valor sugerido de hoje, na
  medalha/celebração e no progresso. **Um único CTA com impacto por tela.**
- Gamificação não compete com a ação: sequência, recorde, nível e missão usam
  a cor secundária ou impacto pontual pequeno; quem manda na tela é o próximo
  passo da pessoa (depositar hoje, confirmar, continuar).
- Verde de sucesso e vermelho de erro são sinal semântico pontual, fora da
  proporção, e devem ser usados pouco. Nunca comunique estado só pela cor:
  acompanhe com texto ou ícone (valor riscado, por exemplo, precisa de marca
  visível além da cor).
- A tela é de celular, muitas vezes sob luz forte: se o contraste só passa no
  limite, escureça o texto ou clareie o fundo. Legibilidade vence enfeite.
- O tom do projeto vale também para a cor: motiva sem punir. Nada de vermelho
  de alarme para dia em branco, missão expirada ou média alta; esses avisos
  usam a cor secundária, sem linguagem visual de culpa.

## Checklist antes de entregar

1. Consigo apontar qual cor é 60, qual é 30 e qual é 10?
2. O impacto aparece só onde pede ação ou atenção máxima, com um CTA por tela?
3. Texto sobre cada cor passa em contraste legível, com o número calculado?
4. Nenhum estado é comunicado só pela cor?
5. Remover o impacto deixaria a tela calma, mas sem ponto de ação? Se sim,
   a proporção está certa.
