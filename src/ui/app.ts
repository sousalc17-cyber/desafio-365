import { hojeCivil } from '../domain/dates';
import { MODOS } from '../domain/grid';
import { formatarReais } from '../domain/money';
import { sugerirValorHoje } from '../domain/suggestion';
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
 * - ok: confirmação mínima com a sugestão de hoje, sem reexibir a configuração;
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
    const hoje = hojeCivil(agora());
    const resultado = sugerirValorHoje({
      estado,
      hoje,
      diasDePagamento: estado.diasDePagamento,
      sinal: 'normal',
    });

    const conteudoSugestao: Array<Node | string> = [];
    if (!resultado.ok) {
      conteudoSugestao.push(
        criar('p', { class: 'motivo-sugestao' }, [
          'Não conseguimos calcular a sugestão de hoje agora. Tente de novo em outro momento.',
        ]),
      );
    } else if (resultado.sugestao === null) {
      conteudoSugestao.push(
        criar('p', { class: 'motivo-sugestao' }, [
          'Você já riscou todos os valores deste desafio.',
        ]),
      );
    } else {
      const sugestao = resultado.sugestao;
      conteudoSugestao.push(
        criar('p', { class: 'valor-sugerido' }, [formatarReais(sugestao.valor)]),
        criar('p', { class: 'motivo-sugestao' }, [sugestao.motivo]),
        criar('p', { class: 'dica' }, [
          'É só uma recomendação: você escolhe o valor livre que quiser.',
        ]),
      );
    }

    const nomeModo = estado.modo === '30' ? 'Desafio 30' : 'Desafio 365';
    const cabecalho = criar('header', { class: 'cabecalho' }, [
      criar('p', { class: 'marca' }, ['Desafio 365']),
      criar('h1', {}, ['Seu desafio já está configurado']),
      criar('p', { class: 'apoio' }, [
        `${nomeModo} · ${formatarDataParaTela(estado.dataInicioDesafio)} a ${formatarDataParaTela(estado.dataFinalDesafio)}`,
      ]),
    ]);
    const cartao = criar(
      'section',
      { class: 'card cartao-sugestao', 'aria-labelledby': 'titulo-sugestao' },
      [
        criar('h2', { class: 'rotulo-sugestao', id: 'titulo-sugestao' }, ['Sugestão de hoje']),
        ...conteudoSugestao,
      ],
    );
    raiz.replaceChildren(criar('main', { class: 'shell tela-inicio' }, [cabecalho, cartao]));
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
