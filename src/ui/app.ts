import { hojeCivil } from '../domain/dates';
import type { UnidadeProgresso } from '../domain/achievements';
import { MODOS } from '../domain/grid';
import { formatarReais } from '../domain/money';
import type { ModoDesafio } from '../domain/types';
import {
  MENSAGEM_ARMAZENAMENTO_INDISPONIVEL,
  carregarEstado,
  comecarDoZero,
  salvarEstado,
} from '../state/persistence';
import type { ArmazenamentoLocal, ResultadoLeitura } from '../state/persistence';
import {
  MENSAGENS_CONFIGURACAO,
  calcularDatasDoDesafio,
  montarEstadoInicial,
} from '../state/setup';
import type { ErrosConfiguracao } from '../state/setup';
import type { EstadoPersistido } from '../state/state';
import { decidirTelaInicial, formatarDataParaTela } from './fluxoInicial';
import { aplicarSincronizacao } from './resumoProgresso';
import type { ResumoConquista, ResumoMissao, ResumoProgresso } from './resumoProgresso';

type Atributos = Readonly<Record<string, string | boolean | undefined>>;

function criar<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  atributos: Atributos = {},
  filhos: ReadonlyArray<Node | string> = [],
): HTMLElementTagNameMap[K] {
  const elemento = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === undefined || valor === false) {
      continue;
    }
    if (valor === true) {
      elemento.setAttribute(nome, '');
    } else {
      elemento.setAttribute(nome, valor);
    }
  }
  for (const filho of filhos) {
    elemento.append(filho);
  }
  return elemento;
}

function pluralizar(quantidade: number, singular: string, plural: string): string {
  return quantidade === 1 ? singular : plural;
}

function formatarPercentual(valor: number): string {
  return `${String(valor).replace('.', ',')}%`;
}

function rotuloUnidade(unidade: UnidadeProgresso, quantidade: number): string {
  switch (unidade) {
    case 'reais':
      return 'reais';
    case 'valores':
      return pluralizar(quantidade, 'valor', 'valores');
    case 'dias':
      return pluralizar(quantidade, 'dia', 'dias');
    case 'missoes':
      return pluralizar(quantidade, 'missão', 'missões');
    case 'depositos':
      return pluralizar(quantidade, 'depósito', 'depósitos');
  }
}

function unidadeDaMissao(tipo: ResumoMissao['tipo'], quantidade: number): string {
  if (tipo === 'cinco-valores') {
    return pluralizar(quantidade, 'valor', 'valores');
  }
  if (tipo === 'quatro-dias') {
    return pluralizar(quantidade, 'dia', 'dias');
  }
  return pluralizar(quantidade, 'dia de pagamento', 'dias de pagamento');
}

function fraseFaltaMissao(missao: ResumoMissao): string {
  if (missao.falta === 0) {
    return 'Meta cumprida.';
  }
  const verbo = missao.falta === 1 ? 'Falta' : 'Faltam';
  return `${verbo} ${missao.falta} ${unidadeDaMissao(missao.tipo, missao.falta)}.`;
}

function formatarProgressoConquista(conquista: ResumoConquista): string {
  if (conquista.unidade === 'reais') {
    return `${formatarReais(conquista.progressoAtual)} de ${formatarReais(conquista.meta)}`;
  }
  return `${conquista.progressoAtual} de ${conquista.meta} ${rotuloUnidade(conquista.unidade, conquista.meta)}`;
}

function fraseFaltaConquista(conquista: ResumoConquista): string {
  if (conquista.falta === 0) {
    return 'Meta alcançada.';
  }
  const verbo = conquista.falta === 1 ? 'Falta' : 'Faltam';
  if (conquista.unidade === 'reais') {
    return `${verbo} ${formatarReais(conquista.falta)}.`;
  }
  return `${verbo} ${conquista.falta} ${rotuloUnidade(conquista.unidade, conquista.falta)}.`;
}

function criarBarraProgresso(percentual: number, rotulo: string): HTMLElement {
  const limitado = Math.max(0, Math.min(100, percentual));
  const barra = criar('div', {
    class: 'barra-progresso',
    role: 'progressbar',
    'aria-label': rotulo,
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': String(limitado),
    'aria-valuetext': `${formatarPercentual(limitado)} da grade`,
  });
  const preenchimento = criar('span', { class: 'barra-progresso__preenchimento' });
  preenchimento.style.width = `${limitado}%`;
  barra.append(preenchimento);
  return barra;
}

function montarCartaoProgresso(resumo: ResumoProgresso): HTMLElement {
  return criar('section', { class: 'cartao-progresso', 'aria-labelledby': 'titulo-guardado' }, [
    criar('h2', { class: 'rotulo', id: 'titulo-guardado' }, ['Guardado até agora']),
    criar('p', { class: 'valor-guardado' }, [formatarReais(resumo.guardado)]),
    criar('p', { class: 'contagem-valores' }, [
      `${resumo.quantidadeRiscada} de ${resumo.quantidadeTotal} valores`,
    ]),
    criarBarraProgresso(resumo.percentual, 'Progresso da grade'),
    criar('p', { class: 'percentual-grade' }, [
      `${formatarPercentual(resumo.percentual)} da grade`,
    ]),
  ]);
}

function montarCartaoSugestao(resumo: ResumoProgresso): HTMLElement {
  const conteudo: Array<Node | string> = [
    criar('h2', { class: 'rotulo', id: 'titulo-sugestao' }, ['Sugestão de hoje']),
  ];
  if (resumo.sugestaoIndisponivel) {
    conteudo.push(
      criar('p', { class: 'motivo-sugestao' }, [
        'Não conseguimos calcular a sugestão de hoje agora. Tente de novo em outro momento.',
      ]),
    );
  } else if (resumo.sugestao === null) {
    conteudo.push(
      criar('p', { class: 'motivo-sugestao' }, [
        'Você já riscou todos os valores deste desafio.',
      ]),
    );
  } else {
    conteudo.push(
      criar('p', { class: 'valor-sugerido' }, [formatarReais(resumo.sugestao.valor)]),
      criar('p', { class: 'motivo-sugestao' }, [resumo.sugestao.motivo]),
      criar('p', { class: 'dica' }, [
        'É só uma recomendação: você escolhe o valor livre que quiser.',
      ]),
    );
  }
  return criar(
    'section',
    { class: 'cartao-sugestao', 'aria-labelledby': 'titulo-sugestao' },
    conteudo,
  );
}

function montarAcoes(): HTMLElement {
  const notaDeposito = criar('p', { class: 'nota-acao', role: 'status', hidden: true }, [
    'O depósito guiado chega na próxima etapa. A sugestão de hoje já está aqui em cima.',
  ]);
  const botaoDepositar = criar('button', { type: 'button', class: 'botao-principal' }, [
    'Depositar hoje',
  ]);
  botaoDepositar.addEventListener('click', () => {
    notaDeposito.hidden = false;
  });
  return criar('section', { class: 'acoes', 'aria-label': 'Próximo passo' }, [
    botaoDepositar,
    notaDeposito,
    criar('button', { type: 'button', class: 'botao-secundario', disabled: true }, [
      'Ver a grade',
    ]),
    criar('button', { type: 'button', class: 'botao-secundario', disabled: true }, [
      'Compartilhar progresso',
    ]),
    criar('p', { class: 'dica' }, [
      'A grade e o compartilhamento chegam nas próximas etapas.',
    ]),
  ]);
}

function montarCartaoMedia(resumo: ResumoProgresso): HTMLElement {
  const conteudo: Array<Node | string> = [
    criar('h2', { id: 'titulo-media' }, ['Média diária restante']),
  ];
  const media = resumo.media;
  if (media === null) {
    conteudo.push(
      criar('p', { class: 'motivo-sugestao' }, [
        'Não conseguimos calcular a média restante agora. Tente de novo em outro momento.',
      ]),
    );
  } else if (media.situacao === 'prazo-encerrado') {
    conteudo.push(
      criar('p', { class: 'motivo-sugestao' }, [
        'O prazo do desafio terminou. O que você guardou continua aqui.',
      ]),
    );
  } else if (media.situacao === 'grade-completa') {
    conteudo.push(
      criar('p', { class: 'valor-medio' }, [formatarReais(0)]),
      criar('p', { class: 'dica' }, ['Você já riscou todos os valores deste desafio.']),
    );
  } else {
    conteudo.push(
      criar('p', { class: 'valor-medio' }, [formatarReais(media.mediaRestante ?? 0)]),
      criar('p', { class: 'dica' }, [
        `${media.diasRestantes} ${pluralizar(media.diasRestantes, 'dia restante', 'dias restantes')}, contando hoje.`,
      ]),
    );
  }
  if (media !== null && media.alerta !== null) {
    conteudo.push(
      criar('p', { class: 'alerta-calmo', role: 'status' }, [media.alerta.mensagem]),
    );
  }
  return criar(
    'section',
    { class: 'card cartao-media', 'aria-labelledby': 'titulo-media' },
    conteudo,
  );
}

function montarCartaoSequencia(resumo: ResumoProgresso): HTMLElement {
  const conteudo: Array<Node | string> = [
    criar('h2', { id: 'titulo-sequencia' }, ['Sua sequência']),
  ];
  const sequencia = resumo.sequencia;
  if (sequencia === null) {
    conteudo.push(
      criar('p', { class: 'motivo-sugestao' }, [
        'Não conseguimos calcular sua sequência agora. Tente de novo em outro momento.',
      ]),
    );
  } else {
    conteudo.push(
      criar('div', { class: 'metricas' }, [
        criar('div', { class: 'metrica' }, [
          criar('span', { class: 'metrica__valor' }, [String(sequencia.sequenciaAtual)]),
          criar('span', { class: 'metrica__rotulo' }, [
            pluralizar(sequencia.sequenciaAtual, 'dia seguido', 'dias seguidos'),
          ]),
        ]),
        criar('div', { class: 'metrica' }, [
          criar('span', { class: 'metrica__valor' }, [String(sequencia.recorde)]),
          criar('span', { class: 'metrica__rotulo' }, ['recorde']),
        ]),
        criar('div', { class: 'metrica' }, [
          criar('span', { class: 'metrica__valor' }, [
            String(sequencia.congelamentosDisponiveis),
          ]),
          criar('span', { class: 'metrica__rotulo' }, [
            pluralizar(
              sequencia.congelamentosDisponiveis,
              'congelamento',
              'congelamentos',
            ),
          ]),
        ]),
      ]),
    );
    if (sequencia.sequenciaAtual === 0 && sequencia.recorde > 0) {
      conteudo.push(
        criar('p', { class: 'dica' }, [
          `Sua melhor sequência continua salva: ${sequencia.recorde} ${pluralizar(sequencia.recorde, 'dia', 'dias')}. Hoje começa outra.`,
        ]),
      );
    } else if (sequencia.sequenciaAtual === 0) {
      conteudo.push(
        criar('p', { class: 'dica' }, ['Sua sequência começa com o primeiro risco.']),
      );
    }
  }
  if (resumo.avisoCongelamento !== null) {
    conteudo.push(
      criar('p', { class: 'aviso-congelamento', role: 'status' }, [
        resumo.avisoCongelamento,
      ]),
    );
  }
  return criar(
    'section',
    { class: 'card cartao-sequencia', 'aria-labelledby': 'titulo-sequencia' },
    conteudo,
  );
}

function montarCartaoNivel(resumo: ResumoProgresso): HTMLElement {
  const nivel = resumo.nivel;
  const conteudo: Array<Node | string> = [
    criar('h2', { id: 'titulo-nivel' }, [`Nível ${nivel.nivel}`]),
  ];
  if (nivel.proximoNivel === null || nivel.valoresParaProximoNivel === null) {
    conteudo.push(criar('p', { class: 'motivo-sugestao' }, ['Nível máximo alcançado.']));
  } else {
    const valores = nivel.valoresParaProximoNivel;
    conteudo.push(
      criar('p', { class: 'motivo-sugestao' }, [
        `${valores === 1 ? 'Falta' : 'Faltam'} ${valores} ${pluralizar(valores, 'valor', 'valores')} para o nível ${nivel.proximoNivel}.`,
      ]),
    );
  }
  return criar(
    'section',
    { class: 'card cartao-nivel', 'aria-labelledby': 'titulo-nivel' },
    conteudo,
  );
}

function montarCartaoMissao(resumo: ResumoProgresso): HTMLElement {
  const conteudo: Array<Node | string> = [
    criar('h2', { id: 'titulo-missao' }, ['Missão da semana']),
  ];
  if (resumo.missao === null) {
    const texto =
      resumo.motivoSemMissao === 'sem-valores-livres'
        ? 'Sem missão agora: você já riscou todos os valores deste desafio.'
        : 'Não conseguimos carregar a missão da semana agora. Tente de novo em outro momento.';
    conteudo.push(criar('p', { class: 'motivo-sugestao' }, [texto]));
  } else {
    const missao = resumo.missao;
    conteudo.push(
      criar('p', { class: 'missao__titulo' }, [missao.titulo]),
      criar('p', { class: 'missao__descricao' }, [missao.descricao]),
      criar('p', { class: 'missao__progresso' }, [
        `${missao.progresso} de ${missao.meta} ${unidadeDaMissao(missao.tipo, missao.meta)}`,
      ]),
    );
    if (missao.falta > 0) {
      conteudo.push(criar('p', { class: 'dica' }, [fraseFaltaMissao(missao)]));
    }
    if (missao.mensagem !== null) {
      conteudo.push(
        criar('p', { class: 'mensagem-missao', role: 'status' }, [missao.mensagem]),
      );
    }
  }
  return criar(
    'section',
    { class: 'card cartao-missao', 'aria-labelledby': 'titulo-missao' },
    conteudo,
  );
}

function montarCartaoConquista(resumo: ResumoProgresso): HTMLElement {
  const conquista = resumo.conquista;
  const conteudo: Array<Node | string> = [
    criar('h2', { id: 'titulo-conquista' }, [
      conquista?.tipo === 'proxima' ? 'Próxima medalha' : 'Medalha mais recente',
    ]),
  ];
  if (conquista === null) {
    const texto = resumo.todasConquistas
      ? 'Você já desbloqueou todas as medalhas deste protótipo.'
      : 'As medalhas aparecem aqui conforme você avança.';
    conteudo.push(criar('p', { class: 'motivo-sugestao' }, [texto]));
  } else {
    conteudo.push(
      criar('p', { class: 'medalha__nome' }, [conquista.nome]),
      criar('p', { class: 'medalha__descricao' }, [conquista.descricao]),
    );
    if (conquista.tipo === 'proxima') {
      conteudo.push(
        criar('p', { class: 'medalha__progresso' }, [
          formatarProgressoConquista(conquista),
        ]),
        criar('p', { class: 'dica' }, [fraseFaltaConquista(conquista)]),
      );
    }
  }
  return criar(
    'section',
    { class: 'card cartao-conquista', 'aria-labelledby': 'titulo-conquista' },
    conteudo,
  );
}

function montarTelaProgresso(
  resumo: ResumoProgresso,
  avisoGravacao: string | null,
): HTMLElement {
  const cabecalho = criar('header', { class: 'cabecalho cabecalho-progresso' }, [
    criar('p', { class: 'marca' }, ['Desafio 365']),
    criar('div', { class: 'cabecalho-progresso__titulo' }, [
      criar('h1', {}, ['Seu progresso']),
      criar('span', { class: 'selo-modo' }, [resumo.nomeModo]),
    ]),
    criar('p', { class: 'apoio' }, [
      `De ${formatarDataParaTela(resumo.dataInicio)} a ${formatarDataParaTela(resumo.dataFinal)}.`,
    ]),
  ]);
  const conteudo: Array<Node | string> = [cabecalho];
  if (avisoGravacao !== null) {
    conteudo.push(
      criar('p', { class: 'aviso-salvamento', role: 'alert' }, [avisoGravacao]),
    );
  }
  conteudo.push(
    montarCartaoProgresso(resumo),
    montarCartaoSugestao(resumo),
    montarAcoes(),
    montarCartaoMedia(resumo),
    montarCartaoSequencia(resumo),
    montarCartaoNivel(resumo),
    montarCartaoMissao(resumo),
    montarCartaoConquista(resumo),
    criar('p', { class: 'aviso-dinheiro' }, [
      'Este aplicativo não é banco, não guarda seu dinheiro e não faz pagamentos. Ele apenas organiza o seu desafio; o depósito você faz na sua conta ou cofrinho.',
    ]),
  );
  return criar('main', { class: 'shell tela-progresso' }, conteudo);
}

/**
 * Acesso ao localStorage do navegador. Se o navegador negar o acesso, devolve um
 * adaptador que recusa as operações para a camada de persistência responder
 * "indisponível" com a mensagem gentil, sem apagar nada.
 */
export function armazenamentoDoNavegador(): ArmazenamentoLocal {
  try {
    const local = window.localStorage;
    if (local) {
      return local;
    }
  } catch {
    // Cai no adaptador que recusa as operações.
  }
  const recusar = (): never => {
    throw new Error('Armazenamento local indisponível.');
  };
  return {
    getItem: recusar,
    setItem: recusar,
    removeItem: recusar,
  };
}

/**
 * Primeira tela do protótipo (issue #10): lê o estado salvo e decide o que mostrar.
 * - sem dados: configuração inicial;
 * - ok: tela inicial de progresso com a gamificação sincronizada, sem reexibir a configuração;
 * - corrompido: mensagem gentil e "começar do zero" somente após confirmação;
 * - indisponível: mensagem gentil, sem apagar nada e sem fingir que salvou.
 */
export function iniciarApp(
  raiz: HTMLElement,
  armazenamento: ArmazenamentoLocal = armazenamentoDoNavegador(),
  agora: () => Date = () => new Date(),
): void {
  const mostrarConformeLeitura = (leitura: ResultadoLeitura): void => {
    const tela = decidirTelaInicial(leitura);
    if (tela === 'configuracao') {
      mostrarConfiguracao();
      return;
    }
    if (tela === 'inicio' && leitura.situacao === 'ok') {
      mostrarInicio(leitura.estado);
      return;
    }
    if (tela === 'dado-corrompido' && leitura.situacao === 'corrompido') {
      mostrarCorrompido(leitura);
      return;
    }
    if (tela === 'armazenamento-indisponivel' && leitura.situacao === 'indisponivel') {
      mostrarIndisponivel(leitura.mensagem);
      return;
    }
    mostrarIndisponivel(MENSAGEM_ARMAZENAMENTO_INDISPONIVEL);
  };

  const mostrarConfiguracao = (): void => {
    const mensagens = new Map<string, HTMLParagraphElement>();
    const campos = new Map<string, HTMLInputElement>();

    const criarMensagem = (chave: keyof ErrosConfiguracao): HTMLParagraphElement => {
      const elemento = criar('p', {
        class: 'campo-erro',
        id: `erro-${chave}`,
        'data-erro': chave,
        role: 'alert',
        hidden: true,
      });
      mensagens.set(chave, elemento);
      return elemento;
    };

    const limparMensagens = (): void => {
      for (const elemento of mensagens.values()) {
        elemento.textContent = '';
        elemento.hidden = true;
      }
      for (const campo of campos.values()) {
        campo.removeAttribute('aria-invalid');
      }
    };

    const limparErroDoCampo = (chave: string): void => {
      const elemento = mensagens.get(chave);
      if (elemento) {
        elemento.textContent = '';
        elemento.hidden = true;
      }
      campos.get(chave)?.removeAttribute('aria-invalid');
    };

    const mostrarErros = (erros: ErrosConfiguracao): void => {
      limparMensagens();
      for (const [chave, texto] of Object.entries(erros)) {
        if (!texto) {
          continue;
        }
        const elemento = mensagens.get(chave);
        if (elemento) {
          elemento.textContent = texto;
          elemento.hidden = false;
        }
        campos.get(chave)?.setAttribute('aria-invalid', 'true');
      }
    };

    const mostrarMensagemGeral = (texto: string): void => {
      const elemento = mensagens.get('geral');
      if (elemento) {
        elemento.textContent = texto;
        elemento.hidden = false;
      }
    };

    const resumoDatas = criar('p', { class: 'resumo-datas', 'aria-live': 'polite' });

    const modoSelecionado = (): ModoDesafio => {
      const marcado = formulario.querySelector<HTMLInputElement>('input[name="modo"]:checked');
      return marcado?.value === '365' ? '365' : '30';
    };

    const atualizarResumo = (): void => {
      const datas = calcularDatasDoDesafio(modoSelecionado(), hojeCivil(agora()));
      if (!datas) {
        resumoDatas.textContent = MENSAGENS_CONFIGURACAO.dataHojeInvalida;
        return;
      }
      resumoDatas.textContent = `Início em ${formatarDataParaTela(datas.dataInicio)} e data final em ${formatarDataParaTela(datas.dataFinal)}, contando ${datas.quantidadeDias} dias.`;
    };

    const criarOpcaoModo = (modo: ModoDesafio): HTMLLabelElement => {
      const config = MODOS[modo];
      const radio = criar('input', {
        type: 'radio',
        name: 'modo',
        value: modo,
        checked: modo === '30',
      });
      radio.addEventListener('change', () => {
        limparErroDoCampo('modo');
        atualizarResumo();
      });
      const descricao =
        modo === '30'
          ? `Porta de entrada: valores de ${formatarReais(config.valorMinimo)} a ${formatarReais(config.valorMaximo)}.`
          : `Valores de ${formatarReais(config.valorMinimo)} a ${formatarReais(config.valorMaximo)} ao longo do ano.`;
      return criar('label', { class: 'opcao-modo' }, [
        radio,
        criar('span', { class: 'opcao-modo__conteudo' }, [
          criar('span', { class: 'opcao-modo__titulo' }, [
            modo === '30' ? 'Desafio 30' : 'Desafio 365',
          ]),
          criar('span', { class: 'opcao-modo__descricao' }, [descricao]),
        ]),
      ]);
    };

    const inputDia = criar('input', {
      id: 'dia-pagamento',
      name: 'primeiroDiaPagamento',
      type: 'text',
      inputmode: 'numeric',
      pattern: '[0-9]*',
      autocomplete: 'off',
      placeholder: 'Ex.: 5',
      'aria-describedby': 'dica-dia erro-primeiroDiaPagamento',
    });
    campos.set('primeiroDiaPagamento', inputDia);
    inputDia.addEventListener('input', () => limparErroDoCampo('primeiroDiaPagamento'));

    const inputSegundo = criar('input', {
      id: 'segundo-dia',
      name: 'segundoDiaPagamento',
      type: 'text',
      inputmode: 'numeric',
      pattern: '[0-9]*',
      autocomplete: 'off',
      placeholder: 'Ex.: 20',
      'aria-describedby': 'dica-segundo-dia erro-segundoDiaPagamento',
    });
    campos.set('segundoDiaPagamento', inputSegundo);
    inputSegundo.addEventListener('input', () => limparErroDoCampo('segundoDiaPagamento'));

    const inputTeto = criar('input', {
      id: 'teto-diario',
      name: 'tetoDiario',
      type: 'text',
      inputmode: 'numeric',
      pattern: '[0-9]*',
      autocomplete: 'off',
      placeholder: 'Ex.: 20',
      'aria-describedby': 'dica-teto erro-tetoDiario',
    });
    campos.set('tetoDiario', inputTeto);
    inputTeto.addEventListener('input', () => limparErroDoCampo('tetoDiario'));

    const inputApelido = criar('input', {
      id: 'apelido',
      name: 'apelido',
      type: 'text',
      autocomplete: 'off',
      placeholder: 'Opcional',
      'aria-describedby': 'dica-apelido erro-apelido',
    });
    campos.set('apelido', inputApelido);
    inputApelido.addEventListener('input', () => limparErroDoCampo('apelido'));

    const cabecalho = criar('header', { class: 'cabecalho' }, [
      criar('p', { class: 'marca' }, ['Desafio 365']),
      criar('h1', {}, ['Comece seu desafio']),
      criar('p', { class: 'apoio' }, [
        'Escolha o modo e informe seus dias de pagamento. Leva menos de um minuto.',
      ]),
    ]);

    const formulario = criar('form', { class: 'formulario', novalidate: true }, [
      criar('fieldset', { class: 'campo-grupo', 'aria-describedby': 'erro-modo' }, [
        criar('legend', { class: 'titulo-campo' }, ['Qual desafio você quer começar?']),
        criarOpcaoModo('30'),
        criarOpcaoModo('365'),
        criarMensagem('modo'),
      ]),
      resumoDatas,
      criar('div', { class: 'campo' }, [
        criar('label', { for: 'dia-pagamento' }, ['Dia de pagamento']),
        criar('p', { class: 'dica', id: 'dica-dia' }, [
          'Informe o dia do mês em que você recebe (1 a 31).',
        ]),
        inputDia,
        criarMensagem('primeiroDiaPagamento'),
      ]),
      criar('div', { class: 'campo' }, [
        criar('label', { for: 'segundo-dia' }, ['Segundo dia de pagamento (opcional)']),
        criar('p', { class: 'dica', id: 'dica-segundo-dia' }, [
          'Se você recebe duas vezes no mês, informe o outro dia.',
        ]),
        inputSegundo,
        criarMensagem('segundoDiaPagamento'),
      ]),
      criar('div', { class: 'campo' }, [
        criar('label', { for: 'teto-diario' }, ['Teto diário confortável (opcional)']),
        criar('p', { class: 'dica', id: 'dica-teto' }, [
          'Valor inteiro em reais, a partir de R$ 1. Deixe vazio se não quiser definir.',
        ]),
        inputTeto,
        criarMensagem('tetoDiario'),
      ]),
      criar('div', { class: 'campo' }, [
        criar('label', { for: 'apelido' }, ['Apelido para compartilhar (opcional)']),
        criar('p', { class: 'dica', id: 'dica-apelido' }, [
          'Até 30 caracteres. Pode ficar vazio.',
        ]),
        inputApelido,
        criarMensagem('apelido'),
      ]),
      criar('p', { class: 'aviso-dinheiro' }, [
        'Este aplicativo não é banco, não guarda seu dinheiro e não faz pagamentos. Ele apenas organiza o seu desafio; o depósito você faz na sua conta ou cofrinho.',
      ]),
      criarMensagem('geral'),
      criar('button', { type: 'submit', class: 'botao-principal' }, ['Começar meu desafio']),
    ]);

    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault();
      const resultado = montarEstadoInicial({
        modo: modoSelecionado(),
        hoje: hojeCivil(agora()),
        primeiroDiaPagamento: inputDia.value,
        segundoDiaPagamento: inputSegundo.value,
        tetoDiario: inputTeto.value,
        apelido: inputApelido.value,
      });
      if (!resultado.ok) {
        mostrarErros(resultado.erros);
        return;
      }
      limparMensagens();
      const gravacao = salvarEstado(armazenamento, resultado.estado);
      if (!gravacao.ok) {
        mostrarMensagemGeral(gravacao.mensagem);
        return;
      }
      mostrarInicio(resultado.estado);
    });

    atualizarResumo();
    raiz.replaceChildren(criar('main', { class: 'shell tela-configuracao' }, [cabecalho, formulario]));
  };

  const mostrarInicio = (estado: EstadoPersistido): void => {
    const aplicacao = aplicarSincronizacao(armazenamento, estado, hojeCivil(agora()));
    const avisoGravacao =
      aplicacao.gravacao !== null && !aplicacao.gravacao.ok
        ? aplicacao.gravacao.mensagem
        : null;
    raiz.replaceChildren(montarTelaProgresso(aplicacao.resumo, avisoGravacao));
  };

  const mostrarCorrompido = (
    leitura: Extract<ResultadoLeitura, { situacao: 'corrompido' }>,
  ): void => {
    const botaoComecar = criar('button', { type: 'button', class: 'botao-secundario' }, [
      'Começar do zero',
    ]);
    const botaoConfirmar = criar('button', { type: 'button', class: 'botao-perigo' }, [
      'Sim, começar do zero',
    ]);
    const botaoCancelar = criar('button', { type: 'button', class: 'botao-secundario' }, [
      'Agora não',
    ]);
    const confirmacao = criar('div', { class: 'confirmacao', hidden: true }, [
      criar('p', { class: 'confirmacao__texto' }, [
        'Isso remove o progresso salvo neste navegador. Tem certeza?',
      ]),
      botaoConfirmar,
      botaoCancelar,
    ]);
    const erroReset = criar('p', { class: 'campo-erro', role: 'alert', hidden: true });

    botaoComecar.addEventListener('click', () => {
      botaoComecar.hidden = true;
      confirmacao.hidden = false;
      erroReset.textContent = '';
      erroReset.hidden = true;
      botaoCancelar.focus();
    });
    botaoCancelar.addEventListener('click', () => {
      confirmacao.hidden = true;
      botaoComecar.hidden = false;
      botaoComecar.focus();
    });
    botaoConfirmar.addEventListener('click', () => {
      const reset = comecarDoZero(armazenamento);
      if (!reset.ok) {
        erroReset.textContent = reset.mensagem;
        erroReset.hidden = false;
        return;
      }
      mostrarConfiguracao();
    });

    const cabecalho = criar('header', { class: 'cabecalho' }, [
      criar('p', { class: 'marca' }, ['Desafio 365']),
      criar('h1', {}, ['Vamos recuperar seu desafio']),
    ]);
    const cartao = criar('section', { class: 'card pilha' }, [
      criar('p', { class: 'texto-aviso' }, [leitura.mensagem]),
      criar('p', { class: 'dica' }, [
        'A importação de backup chega em uma próxima etapa. Esse conteúdo continua guardado até você escolher começar do zero.',
      ]),
      botaoComecar,
      confirmacao,
      erroReset,
    ]);
    raiz.replaceChildren(criar('main', { class: 'shell tela-aviso' }, [cabecalho, cartao]));
  };

  const mostrarIndisponivel = (mensagem: string): void => {
    const botaoTentar = criar('button', { type: 'button', class: 'botao-principal' }, [
      'Tentar de novo',
    ]);
    botaoTentar.addEventListener('click', () => {
      mostrarConformeLeitura(carregarEstado(armazenamento));
    });

    const cabecalho = criar('header', { class: 'cabecalho' }, [
      criar('p', { class: 'marca' }, ['Desafio 365']),
      criar('h1', {}, ['Seu progresso salvo']),
    ]);
    const cartao = criar('section', { class: 'card pilha' }, [
      criar('p', { class: 'texto-aviso' }, [mensagem]),
      criar('p', { class: 'dica' }, ['Nada foi apagado neste navegador.']),
      botaoTentar,
    ]);
    raiz.replaceChildren(criar('main', { class: 'shell tela-aviso' }, [cabecalho, cartao]));
  };

  mostrarConformeLeitura(carregarEstado(armazenamento));
}
