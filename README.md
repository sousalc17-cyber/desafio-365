# Desafio 365

Jogo de guardar dinheiro. A gamificação é pilar do produto desde o primeiro protótipo: ela motiva sem punir.

Este documento é a fonte de verdade do tom de voz e das decisões da fase 0/1. Antes de escrever qualquer texto de tela, confira o glossário e o checklist ao final.

---

## Princípio central

O jogo existe para **ajudar a pessoa a guardar dinheiro**, não para cobrar. Toda mecânica premia o que foi feito; nenhuma registra o que não foi. Progresso nunca é apagado, XP nunca cai, conquista nunca religa, missão que expira não gera dívida. Se um texto faz a pessoa se sentir em falta, ele está errado — mesmo que seja verdadeiro.

## Cinco regras de escrita

1. **Fale com uma pessoa, no presente.** "Você guardou R$ 42." Nunca "o usuário", nunca "deve ser guardado".
2. **Descreva o fato, não julgue.** "Faz 3 dias desde o último risco" e não "você sumiu".
3. **Sempre ofereça o próximo passo possível.** Todo aviso termina com uma ação concreta ou com permissão explícita para descansar.
4. **Celebre curto.** Uma linha, uma animação, sem modal bloqueante, sem som por padrão.
5. **Número grande não é troféu nem ameaça.** Mostrar "12 de 365 valores" e o guardado; não destacar o total de R$ 66.795.

## Regras de forma

- Segunda pessoa, tratamento por "você".
- Frases de até 12 palavras nos cards; até 20 nas telas de detalhe.
- Valores em reais com espaço: `R$ 12`, `R$ 1.240`. Nunca `R$12,00` nem centavos quando forem zero.
- Contagens por extenso só até dez ("três dias"); acima disso, numeral.
- Uma exclamação no máximo por tela, e só em celebração.
- Sem emoji no texto funcional; no máximo um no card de stories, opcional.

## Glossário proibido → substituto

| Não usar | Usar |
|---|---|
| falhou, falha, errou | não riscou, dia em branco |
| atrasado, atraso, em atraso | pendente, em aberto |
| perdeu, perdido, zerou, zerar | (não existe — progresso não se perde) |
| dívida, devendo, saldo negativo | diferença a redistribuir |
| meta não batida, não cumpriu | missão encerrada, nova na segunda |
| streak, ofensiva | sequência |
| infelizmente, ops, eita | (remover a frase inteira) |
| você deveria, precisa correr | se quiser, dá pra... |
| não desista | segue no seu ritmo |

## Microcopy por situação

| Situação | Texto aprovado |
|---|---|
| Primeira abertura | "Escolha um valor e risque. Um por dia já conta." |
| Sugestão do dia | "Faltam 4 dias pro seu pagamento, então hoje dá R$ 12." |
| Botões | "Pouco" · "Normal" · "Sobrou" (sem explicação extra; o valor atualiza na hora) |
| Valor riscado | "R$ 12 guardados. 13 de 365." |
| Desmarcar (mesmo dia) | "Desfazer esse risco?" |
| Conquista desbloqueada | "Medalha nova: Primeiro risco." |
| Congelamento aplicado | "Usei um congelamento pra segurar sua sequência de 12 dias. Sem pressa." |
| Sequência reiniciada sem congelamento | "Sua melhor sequência continua salva: 19 dias. Hoje começa outra." |
| Retorno após dias fora | "Bom te ver. O que você já guardou continua aqui." |
| Missão concluída | "Missão da semana cumprida. +40 XP." |
| Missão expirada | "Missão encerrada. A nova chega na segunda." |
| Ajuste de meta oferecido | "A média de hoje ficou alta. Quer esticar o prazo ou diminuir o alvo? Nada do que você guardou muda." |
| Backup exportado | "Backup salvo. Guarde o arquivo." |
| Backup importado | "Progresso restaurado: 87 valores." |
| Dado corrompido | "Não consegui ler seus dados. Você pode importar um backup ou começar do zero." |

## Nomes das conquistas

Primeiro risco · Três dias · Sete dias · Trinta valores · Primeiro R$ 100 · Primeiro R$ 500 · Metade da grade · Missão cumprida · Sobrou! · Novo recorde.

## Checklist antes de aprovar qualquer texto

1. A frase culpa a pessoa em algum ponto? Se sim, reescrever.
2. Ela termina com uma saída (ação ou permissão para parar)?
3. Cabe em duas linhas num celular de 360px?
4. Usa alguma palavra da lista proibida?
5. Se a pessoa ler isso num dia ruim, ela se sente pior? Se sim, reescrever.

---

## Decisões (fase 0/1)

1. **Modo menor:** Desafio 30 (R$ 1 a 30, total R$ 465) como porta de entrada. Modo 100 fica para depois.
2. **Meta total do modo 365:** mostrar "X de 365 valores" e o valor guardado; sem o total de R$ 66.795 em destaque.
3. **Calendário de pagamento:** a pessoa informa um ou dois dias fixos do mês em que recebe. Isso alimenta a sugestão do dia.
4. **Botão "pouco":** não cria dívida; a diferença se redistribui na média dos dias seguintes.
5. **Riscar e desmarcar:** desmarcar só no mesmo dia; riscar valor de qualquer casa. A grade é lista de valores, não calendário.
6. **Congelamento de sequência:** automático, com aviso gentil. Não perguntar no momento da falha.
7. **Regra anti-desistência:** oferecer ajuste de meta quando a média diária restante passar de 2,5× a mediana dos valores já riscados. Calibrar com uso real.
8. **Grade no celular:** rolável, com confirmação em bottom sheet. Sem paginação por faixas.
9. **Identidade no card:** apelido opcional salvo localmente. Sem login.
10. **Backup:** exportar e importar JSON desde o protótipo.
11. **Publicação:** **Cloudflare Pages**, para testar em celular real. Era Netlify na decisão inicial; trocado em 20/12/2026. Quando houver backend, o banco será **D1 (SQLite)** via Workers; **Supabase não entra agora**, fica como evolução posterior, depois de produção, se fizer sentido. O protótipo continua estático, sem banco e com dados só no navegador.

## Escopo do protótipo (fase 1)

Grade riscável (365 e 30), sugestão do dia com motivo e botões pouco/normal/sobrou, progresso (guardado, %, X de N, média diária restante), sequência com recorde e congelamento, conquistas/medalhas, nível, missão semanal que expira sem penalidade, celebração leve, card de stories e dados apenas no navegador.

Fora: login, servidor, Pix, grupo, ranking, anúncios, temporadas, avatar, moeda virtual, notificações push.

---

## Stack aprovada

- **Vite** — servidor de desenvolvimento e build estático.
- **TypeScript (strict)** — a lógica lida com dinheiro e datas; tipos evitam erro silencioso.
- **CSS puro** com variáveis em `src/styles/tokens.css` — sem framework de UI.
- **Vitest** — testes automatizados da lógica de domínio (`src/**/*.test.ts`), ambiente `node`.
- Sem backend, sem login, sem banco de dados: dados só no navegador.

## Rodar, testar e publicar

### Rodar localmente

Requisitos: Node.js 20+ e npm. Na primeira vez, `npm install`.

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe o servidor local (exposto na rede para testar no celular na mesma rede Wi-Fi). |
| `npm test` | Roda todos os testes uma vez. |
| `npm run test:watch` | Roda os testes em modo observação. |
| `npm run build` | Confere os tipos com `tsc --noEmit` e gera o site estático em `dist/`. |
| `npm run preview` | Serve o build de `dist/` localmente para conferir a versão de produção. |

Os testes ficam ao lado do código (`src/**/*.test.ts`), rodam no ambiente `node` do Vitest e não precisam de rede nem de navegador.

### Publicação no Cloudflare Pages

O protótipo é um site estático: não tem servidor, funções, banco, login nem variáveis de ambiente. O build gera `dist/`, que não vai para o Git.

Configuração do projeto no painel da Cloudflare (conectado ao repositório `sousalc17-cyber/desafio-365`):

- **Branch de produção:** `main`
- **Diretório raiz:** `.` (raiz do repositório)
- **Comando de build:** `npm run build`
- **Diretório de saída:** `dist`
- **Node.js:** 20 ou mais recente
- **Sem variáveis de ambiente, sem comando de deploy extra e sem `wrangler.toml`**

Cada push na `main` dispara um novo build e publicação. Se o build falhar, o site anterior continua no ar. O Cloudflare Pages serve os arquivos de `dist/` e também o conteúdo de `public/` (manifest e ícones) copiado pelo Vite.

**Histórico e decisão de banco:** a ideia inicial era publicar no Netlify; em 20/12/2026 a hospedagem inicial passou a ser o **Cloudflare Pages**. Quando houver backend, o banco será **D1 (SQLite)** via Workers. **Supabase não entra agora** — fica como evolução posterior, depois da etapa de produção, se fizer sentido. Nada disso é usado nesta fase: os dados do protótipo continuam somente no `localStorage` do navegador.

**Link publicado:** copie a URL de produção no painel da Cloudflare (Workers & Pages → projeto → domínio público) e registre aqui após validar no celular. O último build automático confirmado no repositório foi o do commit `d62974e`; o link público ainda precisa ser confirmado no painel.

## Estrutura de pastas

```
public/            manifest, ícones
src/
  main.ts          entrada do app
  styles/          tokens, base e componentes CSS
  domain/          lógica pura do desafio e da gamificação (sem DOM)
  state/           estado, persistência local, backup e seed
  ui/              telas, componentes e compartilhamento
```

Os testes ficam ao lado dos arquivos que cobrem (`*.test.ts`).
