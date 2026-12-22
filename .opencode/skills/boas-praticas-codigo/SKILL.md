---
name: boas-praticas-codigo
description: Use em toda issue do Desafio 365 que crie ou altere código — lógica em src/domain, estado em src/state, telas, testes ou correção de bug. Define o ciclo plan, test, implement, review, verify, uma issue por vez, com evidência de teste e build antes de pedir aprovação.
---

# Boas práticas de código — Desafio 365

O escopo fechado da issue manda. Esta skill define **como** executar dentro
dele; ela nunca amplia o escopo, não adiciona recurso, tela nem dependência.
Ideia boa fora da issue vai anotada no resumo como sugestão, não implementada.

## Antes de codar (plan)

- Leia o AGENTS.md, o README.md e o texto integral da issue antes de tocar em
  qualquer arquivo. Se a issue e o README discordarem, pare e mostre o
  conflito em vez de escolher sozinho.
- Liste, no resumo inicial da tarefa: arquivos que vai criar/alterar, funções
  ou telas afetadas, testes que provam cada critério de aceite e o que fica
  explicitamente fora.
- Requisito ambíguo se pergunta, não se adivinha em silêncio. Plano escrito é
  dado, nunca permissão para pular teste ou validação.

## Teste antes ou junto (test)

- Lógica pura (`src/domain/`, `src/state/`) nasce com teste ao lado
  (`*.test.ts`), cobrindo o caminho feliz, as bordas e as entradas inválidas
  que a issue citar. Veja o teste falhar antes de implementar quando a issue
  for correção de bug, para provar que ele pega o defeito.
- Teste que falha: corrija a implementação. Só corrija o teste se ele estiver
  comprovadamente errado, e diga isso no resumo com o motivo.
- Não apague nem afrouxe teste existente para fazer a suíte passar. Se um
  comportamento aprovado muda, o dado muda junto e a mudança é declarada.
- Datas são civis (dia/mês/ano no fuso da pessoa), nunca instante UTC
  convertido na tela. Dinheiro é inteiro em reais no desafio; nada de ponto
  flutuante decidindo valor riscado.

## Implementação (implement)

- Menor mudança que fecha a issue. Arquivos pequenos e focados, funções
  curtas, nome que diz o que faz em pt-BR de domínio (valor, risco,
  sequência, missão) e inglês só onde o ecossistema pede.
- Prefira criar objeto novo a mutar o existente, principalmente no estado
  persistido: estado antigo válido nunca é destruído por uma escrita nova.
- Sem dependência nova sem a issue aprovar. O protótipo roda só no navegador;
  cada pacote é peso, risco e manutenção.
- Erro tratado com mensagem clara para a pessoa, no tom do projeto (motiva
  sem punir), e detalhe técnico só no console. Nunca engula erro em silêncio:
  dado corrompido, por exemplo, sempre oferece importar backup ou começar do
  zero por escolha da pessoa.

## Revisão do próprio diff (review)

- Antes de declarar pronto, releia o diff inteiro como se não tivesse
  escrito: correção, clareza, nome, tamanho de arquivo, aninhamento, caminho
  de erro e o que acontece nas bordas (grade completa, mês curto, ano
  bissexto, último valor livre, dia em branco).
- Confira que o diff faz **só** o que a issue pediu: nenhum arquivo a mais,
  nenhuma formatação em massa, nenhum segredo, chave ou dado pessoal no
  código ou nos testes.
- Achado crítico ou alto se corrige antes de pedir aprovação, não vira
  observação para depois.

## Verificação com evidência (verify)

- Rode `npm test` e `npm run build` e **mostre a saída dos dois** no resumo.
  "Testes passam" sem saída não é evidência.
- Tela nova ou alterada: descreva como testar no celular ou em viewport
  equivalente (~360 px), com quais dados de exemplo, e o que a pessoa deve
  ver em cada caminho. Quem aprova a tela é Lucas testando, antes do commit.
- Resumo final curto: o que foi criado/alterado, como cada critério da issue
  foi atendido, saída dos comandos e qualquer sugestão fora de escopo.
- Pare e espere aprovação. Commit só depois, em português, referenciando a
  issue no formato que a issue indicar, e push para a main. Nunca avance para
  a próxima issue por conta própria.
