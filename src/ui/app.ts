import { hojeCivil } from '../domain/dates';
import type { UnidadeProgresso } from '../domain/achievements';
import { MODOS } from '../domain/grid';
import { formatarReais } from '../domain/money';
import type { DataCivil, ModoDesafio } from '../domain/types';
import {
  MENSAGEM_ARMAZENAMENTO_INDISPONIVEL,
  carregarEstado,
  comecarDoZero,
  salvarEstado,
} from '../state/persistence';
import type { ArmazenamentoLocal, ResultadoLeitura } from '../state/persistence';
import { exportarBackup, importarBackup } from '../state/backup';
import {
  MENSAGENS_CONFIGURACAO,
  calcularDatasDoDesafio,
  montarEstadoInicial,
} from '../state/setup';
import type { ErrosConfiguracao } from '../state/setup';
import type { EstadoPersistido } from '../state/state';
import {
  MENSAGENS_COMPARTILHAMENTO,
  NOME_ARQUIVO_COMPARTILHAMENTO,
  TITULO_NATIVO_COMPARTILHAMENTO,
  montarDadosCompartilhamento,
} from './compartilhar';
import {
  ALTURA_IMAGEM_COMPARTILHAMENTO,
  LARGURA_IMAGEM_COMPARTILHAMENTO,
  criarArquivoDoCanvasCompartilhamento,
  desenharNoCanvasCompartilhamento,
} from './compartilharImagem';
import {
  MENSAGEM_BACKUP_EXPORTADO,
  MENSAGENS_BACKUP,
  NOME_ARQUIVO_BACKUP,
  mensagemBackupImportado,
  resumoBackupParaConfirmar,
} from './fluxoBackup';
import { decidirTelaInicial, formatarDataParaTela } from './fluxoInicial';
import {
  MENSAGEM_GRADE_COMPLETA_DEPOSITO,
  MENSAGEM_SUGESTAO_INDISPONIVEL,
  SINAIS_DEPOSITO,
  cenaDepositoInicial,
  despacharAcaoNoDeposito,
  montarResumoDeposito,
} from './fluxoDeposito';
import type {
  AcaoDeposito,
  CelebracaoDeposito,
  CenaDeposito,
  ResumoDeposito,
} from './fluxoDeposito';
import type { SinalValor } from '../domain/suggestion';
import {
  FILTROS_GRADE,
  cenaGradeInicial,
  despacharAcaoNaGrade,
  montarGrade,
  rotuloCelula,
} from './gradeValores';
import type { AcaoCenaGrade, CenaGrade, FiltroGrade, FolhaValor } from './gradeValores';
import { aplicarSincronizacao, montarResumo } from './resumoProgresso';
import type { ResumoMedalha, ResumoProgresso } from './resumoProgresso';
import {
  faixaValoresInicio,
  legendaPreviaValores,
  montarDestaqueMedalha,
  montarPreviaValores,
  percentualPorValores,
  periodoDesafioInicio,
} from './inicioVisual';
import { montarMenuLateral } from './menuLateral';
import type { IdTelaApp, ItemMenu, PerfilExibicao } from './menuLateral';
import { ICONES_LUCIDE } from './iconesLucide';
import type { NomeIcone } from './iconesLucide';
import {
  calcularPercentualConquista,
  calcularProgressoNivelVisual,
  formatarDias,
} from './gamificacaoVisual';
import { animarNumero, dispararFestaVisual } from './animacaoVisual';

type Atributos = Readonly<Record<string, string | boolean | undefined>>;

const NAMESPACE_SVG = 'http://www.w3.org/2000/svg';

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

function formatarProgressoConquista(conquista: ResumoMedalha): string {
  if (conquista.unidade === 'reais') {
    return `${formatarReais(conquista.progressoAtual)} de ${formatarReais(conquista.meta)}`;
  }
  return `${conquista.progressoAtual} de ${conquista.meta} ${rotuloUnidade(conquista.unidade, conquista.meta)}`;
}

function fraseFaltaConquista(conquista: ResumoMedalha): string {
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

function criarBarraXp(
  percentual: number,
  rotulo: string,
  valorTexto: string,
  classe = 'barra-xp',
): HTMLElement {
  const limitado = Math.max(0, Math.min(100, Math.round(percentual)));
  const barra = criar('div', {
    class: classe,
    role: 'progressbar',
    'aria-label': rotulo,
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': String(limitado),
    'aria-valuetext': valorTexto,
  });
  const preenchimento = criar('span', { class: 'barra-xp__preenchimento' });
  preenchimento.style.width = `${limitado}%`;
  barra.append(preenchimento);
  return barra;
}

function criarBarraProgressoInicio(percentual: number, valorTexto: string): HTMLElement {
  const limitado = Math.max(0, Math.min(100, percentual));
  const barra = criar('div', {
    class: 'barra-progresso-inicio',
    role: 'progressbar',
    'aria-label': 'Progresso do desafio',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': String(limitado),
    'aria-valuetext': valorTexto,
  });
  const preenchimento = criar('span', { class: 'barra-progresso-inicio__preenchimento' });
  preenchimento.style.width = `${limitado}%`;
  const marcador = criar('span', {
    class: 'barra-progresso-inicio__marcador',
    'aria-hidden': 'true',
  });
  marcador.style.setProperty('--progresso', `${limitado}%`);
  barra.append(preenchimento, marcador);
  return barra;
}

function montarTopoInicio(resumo: ResumoProgresso): HTMLElement {
  return criar('header', { class: 'inicio-topo' }, [
    criar('div', { class: 'inicio-topo__marca' }, [
      criar('span', { class: 'inicio-topo__logo', 'aria-hidden': 'true' }, [
        criarIcone('moeda', 'icone inicio-topo__logo-icone'),
      ]),
      criar('div', { class: 'inicio-topo__texto' }, [
        criar('h1', { class: 'inicio-topo__titulo' }, [resumo.nomeModo]),
        criar('p', { class: 'inicio-topo__periodo' }, [
          periodoDesafioInicio(resumo.dataInicio, resumo.dataFinal),
        ]),
      ]),
    ]),
  ]);
}

function montarCartaoSaldo(resumo: ResumoProgresso): HTMLElement {
  const valorGuardado = criar('p', { class: 'inicio-saldo__valor' }, [
    formatarReais(resumo.guardado),
  ]);
  animarNumero(valorGuardado, resumo.guardado);
  return criar('section', { class: 'inicio-saldo', 'aria-labelledby': 'titulo-saldo' }, [
    criar('h2', { class: 'inicio-saldo__rotulo', id: 'titulo-saldo' }, [
      criarIcone('moeda', 'icone inicio-saldo__rotulo-icone'),
      criar('span', {}, ['Saldo guardado']),
    ]),
    valorGuardado,
    criar('p', { class: 'inicio-saldo__contagem' }, [
      `${resumo.quantidadeRiscada} de ${resumo.quantidadeTotal} valores`,
    ]),
    criarIcone('moeda', 'icone inicio-saldo__marca-dagua'),
  ]);
}

function montarCartaoSequencia(resumo: ResumoProgresso): HTMLElement {
  const sequencia = resumo.sequencia;
  const conteudo: Array<Node | string> = [
    criar('h2', { class: 'oculto-visual', id: 'titulo-sequencia' }, ['Sua sequência']),
  ];
  if (sequencia === null) {
    conteudo.push(
      criar('p', { class: 'inicio-sequencia__indisponivel' }, [
        'Sequência indisponível agora. Tente de novo depois.',
      ]),
    );
  } else {
    const congelamentos = sequencia.congelamentosDisponiveis;
    conteudo.push(
      criar('div', { class: 'inicio-sequencia__linha' }, [
        criar('span', { class: 'inicio-sequencia__chama', 'aria-hidden': 'true' }, [
          criarIcone('chama', 'icone inicio-sequencia__chama-icone'),
        ]),
        criar('p', { class: 'inicio-sequencia__valor' }, [
          criar('strong', {}, [String(sequencia.sequenciaAtual)]),
          ' ',
          criar('span', {}, [pluralizar(sequencia.sequenciaAtual, 'dia', 'dias')]),
        ]),
      ]),
      criar('p', { class: 'inicio-sequencia__rotulo' }, ['de sequência']),
      criar('div', { class: 'inicio-sequencia__detalhes' }, [
        criar('p', {}, [`Recorde de ${formatarDias(sequencia.recorde)}`]),
        criar('p', {}, [
          `${congelamentos} ${pluralizar(congelamentos, 'congelamento', 'congelamentos')}`,
        ]),
      ]),
      criar('p', { class: 'inicio-sequencia__incentivo' }, ['Siga no seu ritmo.']),
    );
  }
  return criar(
    'section',
    { class: 'inicio-sequencia', 'aria-labelledby': 'titulo-sequencia' },
    conteudo,
  );
}

function montarCartaoMedalhaInicio(resumo: ResumoProgresso): HTMLElement {
  const destaque = montarDestaqueMedalha(resumo.conquista);
  const percentual = percentualPorValores(
    resumo.quantidadeRiscada,
    resumo.quantidadeTotal,
  );
  const percentualTexto = formatarPercentual(percentual);
  const contagem = `${resumo.quantidadeRiscada} de ${resumo.quantidadeTotal} valores`;
  const textoMedalha: Array<Node | string> = [];
  if (destaque.selo !== null) {
    textoMedalha.push(criar('p', { class: 'inicio-medalha__selo' }, [destaque.selo]));
  }
  textoMedalha.push(
    criar('h2', { class: 'inicio-medalha__nome', id: 'titulo-medalha-inicio' }, [
      destaque.titulo,
    ]),
    criar('p', { class: 'inicio-medalha__detalhe' }, [destaque.detalhe]),
  );
  return criar(
    'section',
    { class: 'inicio-medalha', 'aria-labelledby': 'titulo-medalha-inicio' },
    [
      criar('div', { class: 'inicio-medalha__topo' }, [
        criar('span', { class: 'inicio-medalha__medalha', 'aria-hidden': 'true' }, [
          criar('span', {
            class: 'inicio-medalha__fita inicio-medalha__fita--esquerda',
          }),
          criar('span', {
            class: 'inicio-medalha__fita inicio-medalha__fita--direita',
          }),
          criar('span', { class: 'inicio-medalha__emblema' }, [
            criarIcone('medalhas', 'icone inicio-medalha__emblema-icone'),
          ]),
        ]),
        criar('div', { class: 'inicio-medalha__texto' }, textoMedalha),
        criar('span', { class: 'inicio-nivel' }, [
          criarIcone('trofeu', 'icone inicio-nivel__icone'),
          criar('span', {}, [`Nível ${resumo.nivel.nivel}`]),
        ]),
      ]),
      criar('div', { class: 'inicio-progresso' }, [
        criar('div', { class: 'inicio-progresso__cabecalho' }, [
          criar('p', { class: 'inicio-progresso__titulo' }, ['Progresso do desafio']),
          criar('p', { class: 'inicio-progresso__percentual' }, [percentualTexto]),
        ]),
        criarBarraProgressoInicio(
          percentual,
          `${percentualTexto} da grade: ${contagem}`,
        ),
        criar('p', { class: 'inicio-progresso__legenda' }, [contagem]),
      ]),
    ],
  );
}

function montarSecaoValoresInicio(
  estado: EstadoPersistido,
  hoje: DataCivil,
  aoAbrirGrade: () => void,
): HTMLElement {
  const previa = montarPreviaValores(estado, hoje);
  const botaoGrade = criar(
    'button',
    { type: 'button', class: 'inicio-valores__abrir' },
    [
      criarIcone('grade', 'icone inicio-valores__abrir-icone'),
      criar('span', {}, ['Abrir grade']),
    ],
  );
  botaoGrade.addEventListener('click', aoAbrirGrade);

  const lista = criar(
    'ul',
    { class: 'inicio-valores__grade', 'aria-label': previa.rotuloAcessivel },
    previa.celulas.map((celula) =>
      criar(
        'li',
        {
          class: `pilula-valor pilula-valor--${celula.estado}`,
          'aria-label': rotuloCelula(celula),
        },
        [formatarReais(celula.valor)],
      ),
    ),
  );

  const conteudo: Array<Node | string> = [
    criar('div', { class: 'inicio-valores__cabecalho' }, [
      criar('div', { class: 'inicio-valores__titulos' }, [
        criar(
          'h2',
          { class: 'inicio-valores__titulo', id: 'titulo-valores-inicio' },
          ['Valores do desafio'],
        ),
        criar('p', { class: 'inicio-valores__faixa' }, [
          faixaValoresInicio(estado.modo),
        ]),
      ]),
      botaoGrade,
    ]),
    lista,
  ];
  const legenda = legendaPreviaValores(previa);
  if (legenda !== null) {
    conteudo.push(criar('p', { class: 'inicio-valores__legenda' }, [legenda]));
  }
  return criar(
    'section',
    { class: 'inicio-valores', 'aria-labelledby': 'titulo-valores-inicio' },
    conteudo,
  );
}

function montarBotaoGuardarHoje(aoDepositar: () => void): HTMLButtonElement {
  const botao = criar(
    'button',
    { type: 'button', class: 'botao-guardar-hoje' },
    [
      criar('span', { class: 'botao-guardar-hoje__rotulo' }, ['Guardar hoje']),
      criarIcone('seta', 'icone botao-guardar-hoje__icone'),
    ],
  );
  botao.addEventListener('click', aoDepositar);
  return botao;
}

function criarTrilhaNiveis(nivelAtual: number, nivelMaximo: number): HTMLElement {
  const marcos: HTMLElement[] = [];
  for (let numero = 1; numero <= nivelMaximo; numero += 1) {
    const classes = ['trilha-niveis__marco'];
    if (numero < nivelAtual) {
      classes.push('trilha-niveis__marco--alcancado');
    } else if (numero === nivelAtual) {
      classes.push('trilha-niveis__marco--atual');
    }
    marcos.push(criar('span', { class: classes.join(' ') }, [String(numero)]));
  }
  return criar(
    'div',
    {
      class: 'trilha-niveis',
      role: 'img',
      'aria-label': `Nível ${nivelAtual} de ${nivelMaximo}`,
    },
    marcos,
  );
}

function montarCartaoNivel(
  resumo: ResumoProgresso,
  opcoes: { readonly comTrilha?: boolean } = {},
): HTMLElement {
  const nivel = resumo.nivel;
  const visual = calcularProgressoNivelVisual(nivel);
  const faltaTexto =
    nivel.proximoNivel === null || nivel.valoresParaProximoNivel === null
      ? 'Nível máximo alcançado.'
      : `${nivel.valoresParaProximoNivel === 1 ? 'Falta' : 'Faltam'} ${
          nivel.valoresParaProximoNivel
        } ${pluralizar(nivel.valoresParaProximoNivel, 'valor', 'valores')} para o nível ${
          nivel.proximoNivel
        }.`;
  const xpTexto = visual.maximo
    ? 'Nível máximo alcançado.'
    : `${visual.xpPercentual}% do caminho até o nível ${visual.proximoNivel}.`;
  const conteudo: Array<Node | string> = [
    criar('div', { class: 'cartao-nivel__cabecalho' }, [
      criar('span', { class: 'cartao-nivel__icone' }, [
        criarIcone('alvo', 'icone cartao-gamificacao__icone-svg'),
      ]),
      criar('h2', { id: 'titulo-nivel' }, [`Nível ${nivel.nivel}`]),
    ]),
  ];
  if (opcoes.comTrilha === true) {
    conteudo.push(criarTrilhaNiveis(visual.nivel, visual.nivelMaximo));
  }
  conteudo.push(
    criarBarraXp(visual.xpPercentual, `XP do nível ${visual.nivel}`, xpTexto),
    criar('p', { class: 'motivo-sugestao cartao-nivel__falta' }, [faltaTexto]),
  );
  return criar(
    'section',
    {
      class: `card cartao-gamificacao cartao-nivel ${
        opcoes.comTrilha === true ? 'cartao-nivel--medalhas' : 'cartao-nivel--inicio'
      }`,
      'aria-labelledby': 'titulo-nivel',
    },
    conteudo,
  );
}

function atualizarStatusBackup(
  status: HTMLParagraphElement,
  texto: string,
  atencao = false,
): void {
  status.textContent = texto;
  status.hidden = false;
  status.className = atencao ? 'status-backup status-backup--atencao' : 'status-backup';
}

function limparStatusBackup(status: HTMLParagraphElement): void {
  status.textContent = '';
  status.hidden = true;
  status.className = 'status-backup';
}

interface ControlesImportacaoBackup {
  readonly botaoImportar: HTMLButtonElement;
  readonly inputArquivo: HTMLInputElement;
  readonly confirmacao: HTMLDivElement;
}

function criarControlesImportacaoBackup(
  armazenamento: ArmazenamentoLocal,
  status: HTMLParagraphElement,
  aoSubstituir: (estado: EstadoPersistido) => void,
  classeBotao = 'botao-secundario',
): ControlesImportacaoBackup {
  let backupPendente: EstadoPersistido | null = null;

  const resumo = criar('p', { class: 'dica confirmacao__detalhe' });
  const botaoConfirmar = criar(
    'button',
    { type: 'button', class: 'botao-principal' },
    [MENSAGENS_BACKUP.botaoConfirmar],
  );
  const botaoCancelar = criar(
    'button',
    { type: 'button', class: 'botao-secundario' },
    [MENSAGENS_BACKUP.botaoCancelar],
  );
  const confirmacao = criar('div', { class: 'confirmacao', hidden: true }, [
    criar('p', { class: 'confirmacao__texto' }, [MENSAGENS_BACKUP.confirmacao]),
    resumo,
    botaoConfirmar,
    botaoCancelar,
  ]);

  const inputArquivo = criar('input', {
    type: 'file',
    accept: 'application/json,.json',
    class: 'entrada-backup',
    tabindex: '-1',
    'aria-hidden': 'true',
  });
  const botaoImportar = criar('button', { type: 'button', class: classeBotao }, [
    MENSAGENS_BACKUP.botaoImportar,
  ]);

  const limparPendencia = (): void => {
    backupPendente = null;
    confirmacao.hidden = true;
  };

  botaoImportar.addEventListener('click', () => {
    inputArquivo.click();
  });

  inputArquivo.addEventListener('change', () => {
    const arquivo = inputArquivo.files?.[0] ?? null;
    inputArquivo.value = '';
    if (arquivo === null) {
      return;
    }
    void (async () => {
      let texto: string;
      try {
        texto = await arquivo.text();
      } catch {
        limparPendencia();
        atualizarStatusBackup(status, MENSAGENS_BACKUP.leituraFalhou, true);
        return;
      }
      const resultado = importarBackup(texto);
      if (!resultado.ok) {
        limparPendencia();
        atualizarStatusBackup(status, resultado.mensagem, true);
        return;
      }
      backupPendente = resultado.estado;
      resumo.textContent = `${resumoBackupParaConfirmar(resultado.estado.riscos.length)} ${MENSAGENS_BACKUP.confirmacaoDetalhe}`;
      confirmacao.hidden = false;
      limparStatusBackup(status);
      botaoCancelar.focus();
    })();
  });

  botaoCancelar.addEventListener('click', () => {
    limparPendencia();
    limparStatusBackup(status);
    botaoImportar.focus();
  });

  botaoConfirmar.addEventListener('click', () => {
    if (backupPendente === null) {
      return;
    }
    const estadoImportado = backupPendente;
    const gravacao = salvarEstado(armazenamento, estadoImportado);
    if (!gravacao.ok) {
      limparPendencia();
      atualizarStatusBackup(status, gravacao.mensagem, true);
      return;
    }
    limparPendencia();
    limparStatusBackup(status);
    aoSubstituir(estadoImportado);
  });

  return { botaoImportar, inputArquivo, confirmacao };
}

function criarIcone(nome: NomeIcone, classe = 'icone'): SVGSVGElement {
  const svg = document.createElementNS(NAMESPACE_SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', classe);
  for (const elemento of ICONES_LUCIDE[nome]) {
    const no = document.createElementNS(NAMESPACE_SVG, elemento.tag);
    for (const [atributo, valor] of Object.entries(elemento.atributos)) {
      no.setAttribute(atributo, valor);
    }
    svg.append(no);
  }
  return svg;
}

function montarPerfilSidebar(perfil: PerfilExibicao): HTMLElement {
  const linhas: HTMLElement[] = [
    criar('p', { class: 'perfil__nome' }, [perfil.nome]),
  ];
  if (perfil.apelido !== null) {
    linhas.push(criar('p', { class: 'perfil__apelido' }, [perfil.apelido]));
  }
  if (perfil.arroba !== null) {
    linhas.push(criar('p', { class: 'perfil__arroba' }, [perfil.arroba]));
  }
  return criar('div', { class: 'perfil' }, [
    criar('span', { class: 'perfil__avatar', 'aria-hidden': 'true' }, [perfil.iniciais]),
    criar('div', { class: 'perfil__texto' }, linhas),
  ]);
}

function focarTitulo(principal: HTMLElement): void {
  const titulo = principal.querySelector<HTMLElement>('h1');
  if (titulo === null) {
    return;
  }
  if (!titulo.hasAttribute('tabindex')) {
    titulo.setAttribute('tabindex', '-1');
  }
  titulo.focus({ preventScroll: true });
}

interface OpcoesShell {
  readonly estadoInicial: EstadoPersistido;
  readonly resumoInicial?: ResumoProgresso;
  readonly telaAtiva: IdTelaApp;
  readonly obterHoje: () => string;
  readonly aoNavegar: (destino: IdTelaApp, estado: EstadoPersistido) => void;
  readonly conteudo: HTMLElement;
}

interface ShellApp {
  readonly elemento: HTMLElement;
  readonly atualizarMenu: (estado: EstadoPersistido, resumo?: ResumoProgresso) => void;
  readonly encerrar: () => void;
}

/**
 * Layout das telas internas: sidebar fixa em tela larga e drawer com foco gerenciado
 * no celular, com topo de perfil e os cinco itens do menu.
 */
function criarShell(opcoes: OpcoesShell): ShellApp {
  let estadoAtual = opcoes.estadoInicial;
  let menuAberto = false;

  const perfilContainer = criar('div', { class: 'sidebar__perfil' });
  const botaoFechar = criar(
    'button',
    { type: 'button', class: 'sidebar__fechar', 'aria-label': 'Fechar menu' },
    [criarIcone('fechar')],
  );
  const lista = criar('ul', { class: 'menu-lista' });
  const sidebar = criar(
    'aside',
    { class: 'sidebar', id: 'menu-lateral', 'aria-label': 'Menu lateral' },
    [
      criar('div', { class: 'sidebar__cabecalho' }, [perfilContainer, botaoFechar]),
      criar('nav', { class: 'menu-navegacao', 'aria-label': 'Navegação principal' }, [lista]),
    ],
  );

  const botaoMenu = criar(
    'button',
    {
      type: 'button',
      class: 'topbar__menu',
      'aria-label': 'Abrir menu',
      'aria-expanded': 'false',
      'aria-controls': 'menu-lateral',
    },
    [criarIcone('menu')],
  );
  const veu = criar('div', { class: 'menu-veu', 'aria-hidden': 'true', hidden: true });
  const topbar = criar('header', { class: 'topbar' }, [
    botaoMenu,
    criar('p', { class: 'marca' }, ['Desafio 365']),
  ]);
  const conteudo = criar(
    'div',
    { class: 'conteudo-app', id: 'conteudo-principal', tabindex: '-1' },
    [opcoes.conteudo],
  );
  const pularLink = criar('a', { class: 'pular-link', href: '#conteudo-principal' }, [
    'Pular para o conteúdo',
  ]);
  const layout = criar('div', { class: 'app-layout' }, [
    pularLink,
    topbar,
    veu,
    sidebar,
    conteudo,
  ]);

  const focaveisNoMenu = (): HTMLElement[] =>
    Array.from(
      sidebar.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((elemento) => elemento.hidden !== true && elemento.tabIndex !== -1);

  const fecharMenu = (devolverFoco: boolean): void => {
    if (!menuAberto) {
      return;
    }
    menuAberto = false;
    layout.classList.remove('menu-aberto');
    veu.hidden = true;
    botaoMenu.setAttribute('aria-expanded', 'false');
    sidebar.removeAttribute('role');
    sidebar.removeAttribute('aria-modal');
    conteudo.inert = false;
    document.body.classList.remove('menu-aberto');
    sincronizarSidebar();
    if (devolverFoco) {
      botaoMenu.focus();
    }
  };

  const abrirMenu = (): void => {
    if (menuAberto) {
      return;
    }
    menuAberto = true;
    layout.classList.add('menu-aberto');
    veu.hidden = false;
    botaoMenu.setAttribute('aria-expanded', 'true');
    sidebar.setAttribute('role', 'dialog');
    sidebar.setAttribute('aria-modal', 'true');
    conteudo.inert = true;
    sidebar.inert = false;
    document.body.classList.add('menu-aberto');
    botaoFechar.focus();
  };

  const aoTeclar = (evento: KeyboardEvent): void => {
    if (!menuAberto) {
      return;
    }
    if (evento.key === 'Escape') {
      evento.preventDefault();
      fecharMenu(true);
      return;
    }
    if (evento.key !== 'Tab') {
      return;
    }
    const focaveis = focaveisNoMenu();
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    if (primeiro === undefined || ultimo === undefined) {
      return;
    }
    const ativo = document.activeElement;
    if (evento.shiftKey) {
      if (ativo === primeiro || !sidebar.contains(ativo)) {
        evento.preventDefault();
        ultimo.focus();
      }
    } else if (ativo === ultimo || !sidebar.contains(ativo)) {
      evento.preventDefault();
      primeiro.focus();
    }
  };
  document.addEventListener('keydown', aoTeclar);

  const consultaDesktop =
    typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 900px)') : null;
  const emTelaLarga = (): boolean => consultaDesktop?.matches === true;
  const sincronizarSidebar = (): void => {
    // Fechada no celular, a sidebar fica inerte e fora da ordem de foco;
    // em tela larga ela está sempre visível e navegável.
    sidebar.inert = !menuAberto && !emTelaLarga();
  };
  const aoMudarTamanho = (evento: MediaQueryListEvent): void => {
    if (evento.matches) {
      fecharMenu(false);
    }
    sincronizarSidebar();
  };
  consultaDesktop?.addEventListener('change', aoMudarTamanho);
  sincronizarSidebar();

  botaoMenu.addEventListener('click', abrirMenu);
  botaoFechar.addEventListener('click', () => fecharMenu(true));
  veu.addEventListener('click', () => fecharMenu(true));
  pularLink.addEventListener('click', (evento) => {
    evento.preventDefault();
    conteudo.focus();
  });

  const atualizarMenu = (estado: EstadoPersistido, resumo?: ResumoProgresso): void => {
    estadoAtual = estado;
    const resumoAtual = resumo ?? montarResumo(estado, opcoes.obterHoje());
    const menu = montarMenuLateral(estado, resumoAtual, opcoes.telaAtiva);
    perfilContainer.replaceChildren(montarPerfilSidebar(menu.perfil));
    lista.replaceChildren(
      ...menu.itens.map((item: ItemMenu) => {
        const texto: HTMLElement[] = [
          criar('span', { class: 'menu-item__rotulo' }, [item.rotulo]),
        ];
        if (item.badge !== null) {
          texto.push(criar('span', { class: 'menu-item__badge' }, [item.badge]));
        }
        const botao = criar(
          'button',
          {
            type: 'button',
            class: `menu-item${item.ativo ? ' menu-item--ativo' : ''}`,
            'data-tela': item.id,
            'aria-current': item.ativo ? 'page' : undefined,
          },
          [
            criar('span', { class: 'menu-item__icone' }, [criarIcone(item.id)]),
            criar('span', { class: 'menu-item__texto' }, texto),
            ...(item.contador !== null
              ? [criar('span', { class: 'menu-item__contador' }, [item.contador])]
              : []),
            criar('span', { class: 'menu-item__seta' }, [criarIcone('seta')]),
          ],
        );
        botao.addEventListener('click', () => {
          if (item.ativo) {
            fecharMenu(true);
            return;
          }
          fecharMenu(false);
          opcoes.aoNavegar(item.id, estadoAtual);
        });
        return criar('li', { class: 'menu-lista__item' }, [botao]);
      }),
    );
  };

  atualizarMenu(opcoes.estadoInicial, opcoes.resumoInicial);

  const encerrar = (): void => {
    document.removeEventListener('keydown', aoTeclar);
    consultaDesktop?.removeEventListener('change', aoMudarTamanho);
    document.body.classList.remove('menu-aberto');
  };

  return { elemento: layout, atualizarMenu, encerrar };
}

function montarCartaoBackup(
  estado: EstadoPersistido,
  armazenamento: ArmazenamentoLocal,
  aoSubstituir: (estado: EstadoPersistido) => void,
): HTMLElement {
  const status = criar('p', {
    class: 'status-backup',
    role: 'status',
    'aria-live': 'polite',
    hidden: true,
  });
  const controles = criarControlesImportacaoBackup(armazenamento, status, aoSubstituir);
  const botaoExportar = criar(
    'button',
    { type: 'button', class: 'botao-secundario' },
    [MENSAGENS_BACKUP.botaoExportar],
  );
  botaoExportar.addEventListener('click', () => {
    try {
      const conteudo = exportarBackup(estado);
      const url = URL.createObjectURL(
        new Blob([conteudo], { type: 'application/json' }),
      );
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = NOME_ARQUIVO_BACKUP;
        link.rel = 'noopener';
        document.body.append(link);
        link.click();
        link.remove();
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      atualizarStatusBackup(status, MENSAGEM_BACKUP_EXPORTADO);
    } catch {
      atualizarStatusBackup(status, MENSAGENS_BACKUP.exportacaoIndisponivel, true);
    }
  });

  return criar(
    'section',
    { class: 'card cartao-backup', 'aria-label': 'Arquivo de backup' },
    [
      criar('div', { class: 'acoes-backup' }, [
        botaoExportar,
        controles.botaoImportar,
        controles.inputArquivo,
      ]),
      controles.confirmacao,
      status,
    ],
  );
}

function montarConteudoInicio(
  resumo: ResumoProgresso,
  estado: EstadoPersistido,
  hoje: DataCivil,
  avisoGravacao: string | null,
  mensagemRetorno: string | null,
  aoDepositar: () => void,
  aoAbrirGrade: () => void,
): HTMLElement {
  const conteudo: Array<Node | string> = [montarTopoInicio(resumo)];
  if (avisoGravacao !== null) {
    conteudo.push(
      criar('p', { class: 'aviso-salvamento', role: 'alert' }, [avisoGravacao]),
    );
  }
  if (mensagemRetorno !== null) {
    conteudo.push(
      criar('p', { class: 'retorno-calmo', role: 'status' }, [mensagemRetorno]),
    );
  }
  if (resumo.avisoCongelamento !== null) {
    conteudo.push(
      criar('p', { class: 'aviso-congelamento', role: 'status' }, [
        resumo.avisoCongelamento,
      ]),
    );
  }
  conteudo.push(
    criar('div', { class: 'inicio-destaque' }, [
      montarCartaoSaldo(resumo),
      montarCartaoSequencia(resumo),
    ]),
    montarCartaoMedalhaInicio(resumo),
    montarSecaoValoresInicio(estado, hoje, aoAbrirGrade),
    montarBotaoGuardarHoje(aoDepositar),
    criar('p', { class: 'aviso-dinheiro' }, [
      'Este aplicativo não é banco, não guarda seu dinheiro e não faz pagamentos. Ele apenas organiza o seu desafio; o depósito você faz na sua conta ou cofrinho.',
    ]),
  );
  return criar('main', { class: 'shell tela-progresso tela-inicio' }, conteudo);
}

function montarItemMedalha(medalha: ResumoMedalha): HTMLElement {
  const desbloqueada = medalha.situacao === 'desbloqueada';
  const badge: HTMLElement[] = [
    criar('span', { class: 'medalha-item__badge' }, [
      criarIcone(
        desbloqueada ? 'trofeu' : 'cadeado',
        'icone medalha-item__badge-icone',
      ),
    ]),
  ];
  if (desbloqueada) {
    badge.push(
      criar('span', { class: 'medalha-item__selo' }, [
        criarIcone('check', 'icone medalha-item__selo-icone'),
      ]),
    );
  }

  const corpo: HTMLElement[] = [
    criar('h2', { class: 'medalha-item__nome' }, [medalha.nome]),
    criar('p', { class: 'medalha-item__descricao' }, [medalha.descricao]),
  ];

  const rodape: HTMLElement[] = [];
  if (desbloqueada) {
    rodape.push(
      criar('p', { class: 'medalha-item__situacao' }, [
        criarIcone('check', 'icone medalha-item__situacao-icone'),
        criar('span', {}, ['Desbloqueada.']),
      ]),
    );
  } else {
    const progressoTexto = formatarProgressoConquista(medalha);
    rodape.push(
      criar('p', { class: 'medalha-item__progresso' }, [progressoTexto]),
      criarBarraXp(
        calcularPercentualConquista(medalha.progressoAtual, medalha.meta),
        `Progresso da medalha ${medalha.nome}`,
        progressoTexto,
        'barra-xp barra-xp--medalha',
      ),
      criar('p', { class: 'dica medalha-item__falta' }, [fraseFaltaConquista(medalha)]),
    );
  }

  return criar(
    'li',
    {
      class: `medalha-item ${
        desbloqueada ? 'medalha-item--desbloqueada' : 'medalha-item--futura'
      }`,
    },
    [
      criar('div', { class: 'medalha-item__topo' }, badge),
      criar('div', { class: 'medalha-item__corpo' }, corpo),
      criar('div', { class: 'medalha-item__rodape' }, rodape),
    ],
  );
}

function montarConteudoMedalhas(
  resumo: ResumoProgresso,
  aoVoltar: () => void,
): HTMLElement {
  const botaoVoltar = criar('button', { type: 'button', class: 'botao-voltar' }, [
    'Voltar ao progresso',
  ]);
  botaoVoltar.addEventListener('click', aoVoltar);
  const cabecalho = criar('header', { class: 'cabecalho cabecalho-pagina' }, [
    botaoVoltar,
    criar('p', { class: 'marca' }, ['Desafio 365']),
    criar('div', { class: 'cabecalho-pagina__titulo' }, [
      criar('h1', {}, ['Medalhas']),
      criar('span', { class: 'selo-modo' }, [resumo.nomeModo]),
    ]),
    criar('p', { class: 'apoio' }, [
      `${resumo.medalhasDesbloqueadas} de ${resumo.totalMedalhas} medalhas desbloqueadas.`,
    ]),
  ]);
  const conteudo: Array<Node | string> = [cabecalho];
  if (resumo.todasConquistas) {
    conteudo.push(
      criar('p', { class: 'retorno-calmo', role: 'status' }, [
        'Você já desbloqueou todas as medalhas.',
      ]),
    );
  }
  conteudo.push(
    montarCartaoNivel(resumo, { comTrilha: true }),
    criar(
      'ul',
      { class: 'lista-medalhas', 'aria-label': 'Medalhas do desafio' },
      resumo.medalhas.map(montarItemMedalha),
    ),
    criar('p', { class: 'aviso-dinheiro' }, [
      'Este aplicativo não é banco, não guarda seu dinheiro e não faz pagamentos. Ele apenas organiza o seu desafio; o depósito você faz na sua conta ou cofrinho.',
    ]),
  );
  return criar('main', { class: 'shell tela-medalhas' }, conteudo);
}

function montarConteudoBackup(
  estado: EstadoPersistido,
  armazenamento: ArmazenamentoLocal,
  aoSubstituir: (estado: EstadoPersistido) => void,
  aoVoltar: () => void,
): HTMLElement {
  const botaoVoltar = criar('button', { type: 'button', class: 'botao-voltar' }, [
    'Voltar ao progresso',
  ]);
  botaoVoltar.addEventListener('click', aoVoltar);
  const cabecalho = criar('header', { class: 'cabecalho cabecalho-pagina' }, [
    botaoVoltar,
    criar('p', { class: 'marca' }, ['Desafio 365']),
    criar('h1', {}, [MENSAGENS_BACKUP.titulo]),
    criar('p', { class: 'apoio' }, [MENSAGENS_BACKUP.descricao]),
  ]);
  return criar('main', { class: 'shell tela-backup' }, [
    cabecalho,
    montarCartaoBackup(estado, armazenamento, aoSubstituir),
    criar('p', { class: 'aviso-dinheiro' }, [
      'Este aplicativo não é banco, não guarda seu dinheiro e não faz pagamentos. Ele apenas organiza o seu desafio; o depósito você faz na sua conta ou cofrinho.',
    ]),
  ]);
}

interface AcoesCartaoEscolhaDeposito {
  readonly aoEscolherSinal: (sinal: SinalValor) => void;
  readonly aoConfirmar: () => void;
  readonly aoAdiar: () => void;
}

function montarCartaoEscolhaDeposito(
  cena: CenaDeposito,
  resumo: ResumoDeposito,
  acoes: AcoesCartaoEscolhaDeposito,
): HTMLElement {
  const conteudo: Array<Node | string> = [
    criar('h2', { id: 'titulo-escolha-deposito' }, ['Quanto você vai guardar hoje?']),
    criar('p', { class: 'apoio' }, [
      'Escolha quanto quer guardar hoje. Nada é riscado antes de confirmar.',
    ]),
  ];

  const grupoSinais = criar('div', {
    class: 'sinais-deposito',
    role: 'group',
    'aria-label': 'Sugestão de hoje',
  });
  for (const opcao of SINAIS_DEPOSITO) {
    const ativo = opcao.id === cena.sinal;
    const botao = criar('button', {
      type: 'button',
      class: `sinal-deposito${ativo ? ' sinal-deposito--ativo' : ''}`,
      'data-sinal': opcao.id,
      'aria-pressed': ativo ? 'true' : 'false',
    }, [opcao.rotulo]);
    botao.addEventListener('click', () => {
      acoes.aoEscolherSinal(opcao.id);
    });
    grupoSinais.append(botao);
  }
  conteudo.push(grupoSinais);

  if (resumo.sugestaoIndisponivel) {
    conteudo.push(
      criar('p', { class: 'aviso-deposito', role: 'status' }, [
        MENSAGEM_SUGESTAO_INDISPONIVEL,
      ]),
    );
  } else if (resumo.valoresLivres.length === 0) {
    conteudo.push(
      criar('p', { class: 'aviso-deposito', role: 'status' }, [
        MENSAGEM_GRADE_COMPLETA_DEPOSITO,
      ]),
    );
  } else if (resumo.sugestao !== null) {
    conteudo.push(
      criar('div', { class: 'sugestao-deposito' }, [
        criar('p', { class: 'rotulo' }, ['Sugestão de hoje']),
        criar('p', { class: 'valor-sugerido' }, [formatarReais(resumo.sugestao.valor)]),
        criar('p', { class: 'motivo-sugestao' }, [resumo.sugestao.motivo]),
      ]),
      criar('p', { class: 'dica' }, [
        'É só uma recomendação: você pode escolher qualquer valor livre.',
      ]),
    );
  } else {
    conteudo.push(
      criar('p', { class: 'motivo-sugestao' }, [
        'Escolha um valor livre abaixo para depositar hoje.',
      ]),
    );
  }

  if (resumo.selecao !== null) {
    const origem =
      resumo.selecao.origem === 'sugestao' ? 'Sugestão de hoje' : 'Escolha manual';
    conteudo.push(
      criar('div', {
        class: 'deposito-escolhido',
        id: 'deposito-escolhido',
        role: 'status',
      }, [
        criar('span', { class: 'deposito-escolhido__rotulo' }, ['Valor escolhido']),
        criar('strong', { class: 'deposito-escolhido__valor' }, [
          formatarReais(resumo.selecao.valor),
        ]),
        criar('span', { class: 'deposito-escolhido__origem' }, [origem]),
      ]),
    );
  } else if (resumo.valoresLivres.length > 0) {
    conteudo.push(
      criar('p', {
        class: 'deposito-escolhido-vazio',
        id: 'deposito-escolhido',
        role: 'status',
      }, ['Escolha um valor livre para depositar.']),
    );
  }

  if (cena.aviso !== null) {
    conteudo.push(
      criar('p', { class: 'deposito-erro', role: 'alert' }, [cena.aviso.texto]),
    );
  }

  const botaoConfirmar = criar('button', {
    type: 'button',
    class: 'botao-principal',
    'aria-describedby': 'deposito-escolhido',
  }, ['Depositei']);
  if (resumo.selecao === null) {
    botaoConfirmar.disabled = true;
  }
  botaoConfirmar.addEventListener('click', () => {
    acoes.aoConfirmar();
  });
  const botaoAdiar = criar('button', {
    type: 'button',
    class: 'botao-secundario',
  }, ['Adiar para amanhã']);
  botaoAdiar.addEventListener('click', () => {
    acoes.aoAdiar();
  });
  conteudo.push(
    criar('div', { class: 'acoes-deposito' }, [botaoConfirmar, botaoAdiar]),
    criar('p', { class: 'dica' }, [
      'Adiar não risca nada e não muda seu progresso.',
    ]),
  );

  return criar('section', {
    class: 'cartao-deposito cartao-escolha-deposito',
    'aria-labelledby': 'titulo-escolha-deposito',
  }, conteudo);
}

function montarCartaoRitmoDeposito(resumo: ResumoDeposito): HTMLElement {
  const conteudo: Array<Node | string> = [
    criar('div', { class: 'deposito-guardado' }, [
      criar('span', { class: 'deposito-guardado__rotulo' }, ['Já guardado']),
      criar('strong', { class: 'deposito-guardado__valor' }, [
        formatarReais(resumo.progresso.guardado),
      ]),
      criar('span', { class: 'deposito-guardado__contagem' }, [
        `${resumo.progresso.quantidadeRiscada} de ${resumo.progresso.quantidadeTotal} valores`,
      ]),
    ]),
    criar('h2', { class: 'rotulo', id: 'titulo-ritmo-deposito' }, ['Média diária restante']),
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
      criar('p', { class: 'motivo-sugestao' }, [
        'Você já riscou todos os valores deste desafio.',
      ]),
    );
  } else {
    conteudo.push(
      criar('p', { class: 'valor-medio' }, [formatarReais(media.mediaRestante ?? 0)]),
      criar('p', { class: 'dica' }, [
        `${media.diasRestantes} ${pluralizar(media.diasRestantes, 'dia restante', 'dias restantes')}, contando hoje.`,
      ]),
    );
  }
  if (resumo.alertaAntiDesistencia !== null) {
    conteudo.push(
      criar('p', { class: 'alerta-calmo', role: 'status' }, [
        resumo.alertaAntiDesistencia,
      ]),
    );
  }
  return criar('section', {
    class: 'cartao-deposito cartao-ritmo-deposito',
    'aria-labelledby': 'titulo-ritmo-deposito',
  }, conteudo);
}

function montarCartaoLivresDeposito(
  resumo: ResumoDeposito,
  aoSelecionar: (valor: number) => void,
): HTMLElement | null {
  if (resumo.valoresLivres.length === 0) {
    return null;
  }
  const grade = criar('div', {
    class: 'grade-valores grade-deposito',
    role: 'group',
    'aria-label': 'Valores livres para escolher',
  });
  for (const valor of resumo.valoresLivres) {
    const escolhido = resumo.selecao?.origem === 'manual' && resumo.selecao.valor === valor;
    const conteudoCelula: Array<Node | string> = [
      criar('span', { class: 'celula-grade__valor' }, [formatarReais(valor)]),
    ];
    if (escolhido) {
      conteudoCelula.push(
        criar('span', { class: 'celula-grade__marca' }, ['escolhido']),
      );
    }
    const botao = criar('button', {
      type: 'button',
      class: `celula-grade celula-grade--livre${escolhido ? ' celula-grade--escolhido' : ''}`,
      'data-valor': String(valor),
      'data-estado': 'livre',
      'aria-pressed': escolhido ? 'true' : 'false',
      'aria-label': `${formatarReais(valor)}, livre${escolhido ? ', escolhido' : ''}`,
    }, conteudoCelula);
    botao.addEventListener('click', () => {
      aoSelecionar(valor);
    });
    grade.append(botao);
  }
  return criar('section', {
    class: 'cartao-deposito cartao-livres-deposito',
    'aria-labelledby': 'titulo-livres-deposito',
  }, [
    criar('h2', { id: 'titulo-livres-deposito' }, ['Escolher outro valor livre']),
    criar('p', { class: 'dica' }, [
      'Toque em um valor para escolher. Nada é riscado até você confirmar.',
    ]),
    grade,
  ]);
}

function montarCelebracaoDeposito(
  celebracao: CelebracaoDeposito,
  aoConcluir: () => void,
): HTMLElement {
  const iconeEmblema =
    celebracao.medalhas.length > 0
      ? 'trofeu'
      : celebracao.nivel !== null
        ? 'tendencia'
        : 'mao-moeda';
  const conteudo: Array<Node | string> = [
    criar('div', { class: 'celebracao__topo' }, [
      criar('p', { class: 'celebracao__rotulo' }, ['Depósito de hoje']),
      criar('span', { class: 'celebracao__emblema' }, [
        criarIcone(iconeEmblema, 'icone celebracao__emblema-icone'),
      ]),
    ]),
    criar('h2', {
      class: 'celebracao__titulo',
      id: 'titulo-celebracao',
      tabindex: '-1',
    }, ['Valor riscado hoje']),
    criar('p', { class: 'celebracao__destaque' }, [celebracao.destaque]),
    criar('p', { class: 'celebracao__resumo' }, [celebracao.resumo]),
  ];
  if (celebracao.medalhas.length > 0) {
    const lista = criar('ul', {
      class: 'celebracao__medalhas',
      'aria-label': 'Medalhas novas',
    });
    for (const medalha of celebracao.medalhas) {
      lista.append(
        criar('li', { class: 'celebracao__medalha' }, [
          criarIcone('trofeu', 'icone celebracao__medalha-icone'),
          criar('span', {}, [medalha.mensagem]),
        ]),
      );
    }
    conteudo.push(lista);
  }
  if (celebracao.nivel !== null) {
    conteudo.push(
      criar('p', { class: 'celebracao__nivel' }, [
        criarIcone('tendencia', 'icone celebracao__nivel-icone'),
        criar('span', {}, [celebracao.nivel.mensagem]),
      ]),
    );
  }
  if (celebracao.avisoCongelamento !== null) {
    conteudo.push(
      criar('p', { class: 'aviso-congelamento', role: 'status' }, [
        celebracao.avisoCongelamento,
      ]),
    );
  }
  const botaoConcluir = criar('button', {
    type: 'button',
    class: 'botao-principal',
  }, ['Ver meu progresso']);
  botaoConcluir.addEventListener('click', aoConcluir);
  conteudo.push(botaoConcluir);
  return criar('section', {
    class: `celebracao celebracao--${celebracao.tipo}`,
    'aria-labelledby': 'titulo-celebracao',
    'data-celebracao': celebracao.tipo,
  }, conteudo);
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
 * Verifica se o navegador oferece compartilhamento nativo de arquivos.
 * Sem essa checagem, a tela oferece salvar a imagem como alternativa clara.
 */
function suportaCompartilhamentoDeArquivos(): boolean {
  try {
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      return false;
    }
    const arquivoTeste = new File([''], 'teste.png', { type: 'image/png' });
    return navigator.canShare({ files: [arquivoTeste] });
  } catch {
    return false;
  }
}

/**
 * Primeira tela do protótipo (issue #10): lê o estado salvo e decide o que mostrar.
 * - sem dados: configuração inicial;
 * - ok: tela inicial de progresso com a gamificação sincronizada, sem reexibir a configuração,
 *   com acesso à grade riscável de valores (issue #12);
 * - corrompido: mensagem gentil e "começar do zero" somente após confirmação;
 * - indisponível: mensagem gentil, sem apagar nada e sem fingir que salvou.
 */
export function iniciarApp(
  raiz: HTMLElement,
  armazenamento: ArmazenamentoLocal = armazenamentoDoNavegador(),
  agora: () => Date = () => new Date(),
): void {
  let encerrarTelaAtual: (() => void) | null = null;

  /** Troca a tela visível e encerra os listeners da tela anterior. */
  const montarTela = (elementos: readonly Node[], encerrar?: () => void): void => {
    encerrarTelaAtual?.();
    encerrarTelaAtual = encerrar ?? null;
    raiz.replaceChildren(...elementos);
  };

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

    const inputNome = criar('input', {
      id: 'nome',
      name: 'nome',
      type: 'text',
      autocomplete: 'off',
      placeholder: 'Ex.: Ana Souza',
      'aria-describedby': 'dica-nome erro-nome',
    });
    campos.set('nome', inputNome);
    inputNome.addEventListener('input', () => limparErroDoCampo('nome'));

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

    const inputArroba = criar('input', {
      id: 'arroba',
      name: 'arroba',
      type: 'text',
      autocomplete: 'off',
      autocapitalize: 'none',
      spellcheck: 'false',
      placeholder: 'Ex.: @ana',
      'aria-describedby': 'dica-arroba erro-arroba',
    });
    campos.set('arroba', inputArroba);
    inputArroba.addEventListener('input', () => limparErroDoCampo('arroba'));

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
        criar('label', { for: 'nome' }, ['Nome (opcional)']),
        criar('p', { class: 'dica', id: 'dica-nome' }, [
          'Até 40 caracteres. Aparece no perfil. Pode ficar vazio.',
        ]),
        inputNome,
        criarMensagem('nome'),
      ]),
      criar('div', { class: 'campo' }, [
        criar('label', { for: 'apelido' }, ['Apelido ou nickname (opcional)']),
        criar('p', { class: 'dica', id: 'dica-apelido' }, [
          'Até 30 caracteres. Aparece no perfil e no card de compartilhar. Opcional.',
        ]),
        inputApelido,
        criarMensagem('apelido'),
      ]),
      criar('div', { class: 'campo' }, [
        criar('label', { for: 'arroba' }, ['Arroba (opcional)']),
        criar('p', { class: 'dica', id: 'dica-arroba' }, [
          'Até 20 caracteres, sem espaços. Pode ficar vazia. O @ inicial é opcional.',
        ]),
        inputArroba,
        criarMensagem('arroba'),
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
        nome: inputNome.value,
        apelido: inputApelido.value,
        arroba: inputArroba.value,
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
    montarTela([
      criar('main', { class: 'shell tela-configuracao' }, [cabecalho, formulario]),
    ]);
  };

  const mostrarInicio = (
    estado: EstadoPersistido,
    mensagemRetorno: string | null = null,
  ): void => {
    const medalhasAntes = estado.gamificacao.idsConquistasDesbloqueadas.length;
    const hoje = hojeCivil(agora());
    const aplicacao = aplicarSincronizacao(armazenamento, estado, hoje);
    const medalhasNovas =
      aplicacao.estado.gamificacao.idsConquistasDesbloqueadas.length > medalhasAntes;
    const avisoGravacao =
      aplicacao.gravacao !== null && !aplicacao.gravacao.ok
        ? aplicacao.gravacao.mensagem
        : null;
    const conteudo = montarConteudoInicio(
      aplicacao.resumo,
      aplicacao.estado,
      hoje,
      avisoGravacao,
      mensagemRetorno,
      () => {
        mostrarDeposito(aplicacao.estado);
      },
      () => {
        mostrarGrade(aplicacao.estado);
      },
    );
    const shell = criarShell({
      estadoInicial: aplicacao.estado,
      resumoInicial: aplicacao.resumo,
      telaAtiva: 'inicio',
      obterHoje: () => hojeCivil(agora()),
      aoNavegar: navegar,
      conteudo,
    });
    let cancelarFesta: (() => void) | null = null;
    const encerrarTela = (): void => {
      cancelarFesta?.();
      cancelarFesta = null;
      shell.encerrar();
    };
    montarTela([shell.elemento], encerrarTela);
    focarTitulo(conteudo);
    window.scrollTo(0, 0);
    if (medalhasNovas) {
      cancelarFesta = dispararFestaVisual(
        conteudo.querySelector<HTMLElement>('.inicio-medalha'),
        'medalha',
      );
    }
  };

  const mostrarGrade = (estadoInicial: EstadoPersistido): void => {
    let cena: CenaGrade = cenaGradeInicial(estadoInicial);

    const botaoVoltar = criar('button', { type: 'button', class: 'botao-voltar' }, [
      'Voltar ao progresso',
    ]);
    botaoVoltar.addEventListener('click', () => {
      mostrarInicio(cena.estado);
    });
    const seloModo = criar('span', { class: 'selo-modo' }, [
      estadoInicial.modo === '30' ? 'Desafio 30' : 'Desafio 365',
    ]);
    const resumo = criar('section', {
      class: 'resumo-grade',
      'aria-label': 'Seu progresso',
    });
    const aviso = criar('p', {
      class: 'aviso-grade',
      role: 'status',
      'aria-live': 'polite',
      hidden: true,
    });
    const filtros = new Map<FiltroGrade, HTMLButtonElement>();
    const filtrosContainer = criar('div', {
      class: 'filtros-grade',
      role: 'group',
      'aria-label': 'Filtrar valores',
    });
    const descricaoFiltro = criar('p', { class: 'grade-filtro-status', role: 'status' });
    const sugestao = criar('p', { class: 'grade-sugestao' });
    const gradeContainer = criar('div', {
      class: 'grade-valores',
      role: 'group',
      'aria-label': 'Valores da grade',
    });
    const legenda = criar('ul', { class: 'legenda-grade', 'aria-label': 'Legenda da grade' }, [
      criar('li', { class: 'legenda-grade__item' }, [
        criar('span', {
          class: 'legenda-grade__marca legenda-grade__marca--livre',
          'aria-hidden': 'true',
        }),
        'Livre',
      ]),
      criar('li', { class: 'legenda-grade__item' }, [
        criar('span', {
          class: 'legenda-grade__marca legenda-grade__marca--riscado',
          'aria-hidden': 'true',
        }),
        'Riscado',
      ]),
      criar('li', { class: 'legenda-grade__item' }, [
        criar('span', {
          class: 'legenda-grade__marca legenda-grade__marca--sugerido',
          'aria-hidden': 'true',
        }),
        'Sugestão de hoje',
      ]),
    ]);
    const dialogo = criar('dialog', {
      class: 'folha-grade',
      'aria-labelledby': 'titulo-folha',
    });

    const despachar = (
      acao: AcaoCenaGrade,
      topo = false,
      focoValor: number | null = null,
    ): void => {
      const resultado = despacharAcaoNaGrade(armazenamento, cena, acao);
      cena = resultado.cena;
      shell.atualizarMenu(cena.estado);
      renderizar({ topo, focoValor });
    };

    const cancelarFolha = (): void => {
      const valor = cena.folha?.valor ?? null;
      despachar({ tipo: 'cancelar' }, false, valor);
    };

    const montarFolha = (folha: FolhaValor): void => {
      const botaoFechar = criar('button', {
        type: 'button',
        class: 'folha-grade__fechar',
        'aria-label': 'Fechar',
      }, ['×']);
      botaoFechar.addEventListener('click', cancelarFolha);

      const acoes: HTMLElement[] = [];
      if (folha.rotuloConfirmar !== null) {
        const botaoConfirmar = criar('button', {
          type: 'button',
          class: 'botao-principal',
        }, [folha.rotuloConfirmar]);
        botaoConfirmar.addEventListener('click', () => {
          if (folha.tipo === 'confirmar-risco') {
            despachar({ tipo: 'confirmar', hoje: hojeCivil(agora()) }, false, folha.valor);
          } else {
            despachar({ tipo: 'desfazer', hoje: hojeCivil(agora()) }, false, folha.valor);
          }
        });
        acoes.push(botaoConfirmar);
      }
      const botaoCancelar = criar('button', {
        type: 'button',
        class: 'botao-secundario folha-grade__cancelar',
      }, [folha.rotuloCancelar]);
      botaoCancelar.addEventListener('click', cancelarFolha);
      acoes.push(botaoCancelar);

      const conteudo: Array<Node | string> = [
        criar('div', { class: 'folha-grade__alca', 'aria-hidden': 'true' }),
        botaoFechar,
        criar('h2', { class: 'folha-grade__titulo', id: 'titulo-folha' }, [folha.titulo]),
        criar('p', { class: 'folha-grade__valor' }, [formatarReais(folha.valor)]),
        criar('p', { class: 'folha-grade__mensagem' }, [folha.mensagem]),
      ];
      if (folha.nota !== null) {
        conteudo.push(criar('p', { class: 'folha-grade__nota' }, [folha.nota]));
      }
      conteudo.push(criar('div', { class: 'folha-grade__acoes' }, acoes));
      dialogo.replaceChildren(
        criar('div', { class: 'folha-grade__conteudo' }, conteudo),
      );
    };

    const renderizar = (
      opcoes: { readonly topo?: boolean; readonly focoValor?: number | null } = {},
    ): void => {
      const hoje = hojeCivil(agora());
      const grade = montarGrade(cena.estado, hoje, cena.filtro);
      seloModo.textContent = grade.modo === '30' ? 'Desafio 30' : 'Desafio 365';

      const guardado = grade.progresso.guardado;
      const guardadoTexto = `${formatarReais(guardado)} ${guardado === 1 ? 'guardado' : 'guardados'}`;
      resumo.replaceChildren(
        criar('p', { class: 'resumo-grade__valor' }, [guardadoTexto]),
        criar('p', { class: 'resumo-grade__contagem' }, [
          `${grade.progresso.quantidadeRiscada} de ${grade.progresso.quantidadeTotal} valores`,
        ]),
        criarBarraProgresso(grade.progresso.percentual, 'Progresso da grade'),
        criar('p', { class: 'percentual-grade' }, [
          `${formatarPercentual(grade.progresso.percentual)} da grade`,
        ]),
      );

      if (cena.aviso === null) {
        aviso.hidden = true;
        aviso.textContent = '';
        aviso.className = 'aviso-grade';
      } else {
        aviso.hidden = false;
        aviso.textContent = cena.aviso.texto;
        aviso.className = `aviso-grade aviso-grade--${cena.aviso.tipo}`;
      }

      for (const [id, botao] of filtros) {
        const ativo = id === cena.filtro;
        botao.setAttribute('aria-pressed', ativo ? 'true' : 'false');
        botao.classList.toggle('filtro-grade--ativo', ativo);
      }
      descricaoFiltro.textContent = grade.descricaoFiltro;

      if (grade.sugestao !== null) {
        sugestao.textContent = `Sugestão de hoje: ${formatarReais(grade.sugestao.valor)}.`;
      } else if (grade.sugestaoIndisponivel) {
        sugestao.textContent = 'Não conseguimos calcular a sugestão de hoje agora.';
      } else {
        sugestao.textContent = 'Você já riscou todos os valores deste desafio.';
      }

      const rolagemAnterior = gradeContainer.scrollTop;
      if (grade.celulas.length === 0) {
        const nomeFiltro = cena.filtro === 'menores-livres' ? 'menores' : 'maiores';
        gradeContainer.replaceChildren(
          criar('p', { class: 'grade-vazia' }, [
            `Todos os valores ${nomeFiltro} deste filtro já estão riscados. Toque em "Todos" para ver a grade inteira.`,
          ]),
        );
      } else {
        gradeContainer.replaceChildren(
          ...grade.celulas.map((celula) => {
            const conteudoCelula: Array<Node | string> = [
              criar('span', { class: 'celula-grade__valor' }, [
                formatarReais(celula.valor),
              ]),
            ];
            if (celula.estado === 'sugerido') {
              conteudoCelula.push(
                criar('span', { class: 'celula-grade__marca' }, ['hoje']),
              );
            } else if (celula.estado === 'riscado') {
              conteudoCelula.push(
                criar('span', { class: 'celula-grade__marca' }, ['guardado']),
              );
            }
            const botaoCelula = criar('button', {
              type: 'button',
              class: `celula-grade celula-grade--${celula.estado}`,
              'data-valor': String(celula.valor),
              'data-estado': celula.estado,
              'aria-label': rotuloCelula(celula),
            }, conteudoCelula);
            botaoCelula.addEventListener('click', () => {
              despachar({
                tipo: 'abrir',
                valor: celula.valor,
                hoje: hojeCivil(agora()),
              });
            });
            return botaoCelula;
          }),
        );
      }
      gradeContainer.scrollTop = opcoes.topo === true ? 0 : rolagemAnterior;

      if (cena.folha !== null) {
        montarFolha(cena.folha);
        if (!dialogo.open) {
          dialogo.showModal();
          dialogo.querySelector<HTMLButtonElement>('.folha-grade__cancelar')?.focus();
        }
      } else if (dialogo.open) {
        dialogo.close();
      }

      if (cena.folha === null && opcoes.focoValor != null) {
        const alvo = gradeContainer.querySelector<HTMLButtonElement>(
          `[data-valor="${opcoes.focoValor}"]`,
        );
        if (alvo) {
          alvo.focus();
        } else {
          filtros.get(cena.filtro)?.focus();
        }
      }
    };

    for (const opcao of FILTROS_GRADE) {
      const botao = criar('button', {
        type: 'button',
        class: 'filtro-grade',
        'data-filtro': opcao.id,
        'aria-pressed': 'false',
      }, [opcao.rotulo]);
      botao.addEventListener('click', () => {
        despachar({ tipo: 'filtrar', filtro: opcao.id }, true);
      });
      filtros.set(opcao.id, botao);
      filtrosContainer.append(botao);
    }

    dialogo.addEventListener('cancel', (evento) => {
      evento.preventDefault();
      cancelarFolha();
    });
    dialogo.addEventListener('click', (evento) => {
      if (evento.target === dialogo) {
        cancelarFolha();
      }
    });

    const cabecalho = criar('header', { class: 'cabecalho cabecalho-grade' }, [
      botaoVoltar,
      criar('p', { class: 'marca' }, ['Desafio 365']),
      criar('div', { class: 'cabecalho-grade__titulo' }, [
        criar('h1', {}, ['Sua grade']),
        seloModo,
      ]),
    ]);
    const painel = criar('section', {
      class: 'painel-grade',
      'aria-labelledby': 'titulo-filtros',
    }, [
      criar('h2', { class: 'rotulo', id: 'titulo-filtros' }, ['Filtrar valores']),
      filtrosContainer,
      descricaoFiltro,
      sugestao,
      legenda,
      gradeContainer,
      criar('p', { class: 'dica' }, [
        'Toque em um valor para riscar ou ver a data do depósito.',
      ]),
    ]);
    const main = criar('main', { class: 'shell tela-grade' }, [
      cabecalho,
      resumo,
      aviso,
      painel,
      criar('p', { class: 'aviso-dinheiro' }, [
        'Este aplicativo não guarda seu dinheiro, não faz pagamentos e não é banco. O depósito você faz na sua conta ou cofrinho.',
      ]),
    ]);
    const shell = criarShell({
      estadoInicial,
      telaAtiva: 'grade',
      obterHoje: () => hojeCivil(agora()),
      aoNavegar: navegar,
      conteudo: main,
    });
    montarTela([shell.elemento, dialogo], shell.encerrar);
    focarTitulo(main);
    renderizar();
  };

  type FocoDeposito =
    | { readonly tipo: 'sinal'; readonly sinal: SinalValor }
    | { readonly tipo: 'valor'; readonly valor: number }
    | { readonly tipo: 'celebracao' }
    | { readonly tipo: 'inicio' };

  const mostrarDeposito = (estadoInicial: EstadoPersistido): void => {
    let cena: CenaDeposito = cenaDepositoInicial(estadoInicial, hojeCivil(agora()));

    const botaoVoltar = criar('button', { type: 'button', class: 'botao-voltar' }, [
      'Voltar ao progresso',
    ]);
    botaoVoltar.addEventListener('click', () => {
      mostrarInicio(cena.estado);
    });
    const seloModo = criar('span', { class: 'selo-modo' }, [
      estadoInicial.modo === '30' ? 'Desafio 30' : 'Desafio 365',
    ]);
    const titulo = criar('h1', { id: 'titulo-deposito', tabindex: '-1' }, [
      'Depositar hoje',
    ]);
    const cabecalho = criar('header', { class: 'cabecalho cabecalho-deposito' }, [
      botaoVoltar,
      criar('p', { class: 'marca' }, ['Desafio 365']),
      criar('div', { class: 'cabecalho-deposito__titulo' }, [titulo, seloModo]),
    ]);
    const corpo = criar('div', { class: 'conteudo-deposito' });
    const main = criar('main', { class: 'shell tela-deposito' }, [
      cabecalho,
      corpo,
      criar('p', { class: 'aviso-dinheiro' }, [
        'Este aplicativo não guarda seu dinheiro, não faz pagamentos e não é banco. O depósito você faz na sua conta ou cofrinho.',
      ]),
    ]);
    const shell = criarShell({
      estadoInicial,
      telaAtiva: 'inicio',
      obterHoje: () => hojeCivil(agora()),
      aoNavegar: navegar,
      conteudo: main,
    });
    let cancelarFesta: (() => void) | null = null;
    const encerrarTela = (): void => {
      cancelarFesta?.();
      cancelarFesta = null;
      shell.encerrar();
    };
    montarTela([shell.elemento], encerrarTela);
    window.scrollTo(0, 0);

    const focar = (foco: FocoDeposito | null): void => {
      if (foco === null) {
        return;
      }
      if (foco.tipo === 'inicio') {
        titulo.focus();
        return;
      }
      if (foco.tipo === 'celebracao') {
        corpo.querySelector<HTMLElement>('#titulo-celebracao')?.focus();
        return;
      }
      if (foco.tipo === 'sinal') {
        corpo.querySelector<HTMLButtonElement>(`[data-sinal="${foco.sinal}"]`)?.focus();
        return;
      }
      corpo.querySelector<HTMLButtonElement>(`[data-valor="${foco.valor}"]`)?.focus();
    };

    const renderizar = (foco: FocoDeposito | null): void => {
      const hoje = hojeCivil(agora());
      const resumo = montarResumoDeposito(cena, hoje);
      seloModo.textContent = resumo.nomeModo;

      if (cena.celebracao !== null) {
        const celebracao = cena.celebracao;
        cancelarFesta?.();
        cancelarFesta = null;
        const cartaoCelebracao = montarCelebracaoDeposito(celebracao, () => {
          mostrarInicio(cena.estado);
        });
        corpo.replaceChildren(cartaoCelebracao);
        focar({ tipo: 'celebracao' });
        cancelarFesta = dispararFestaVisual(
          cartaoCelebracao,
          celebracao.medalhas.length > 0 ? 'medalha' : 'leve',
        );
        return;
      }

      cancelarFesta?.();
      cancelarFesta = null;
      const partes: HTMLElement[] = [
        montarCartaoEscolhaDeposito(cena, resumo, {
          aoEscolherSinal: (sinal) => {
            despachar({ tipo: 'sinal', sinal, hoje: hojeCivil(agora()) }, {
              tipo: 'sinal',
              sinal,
            });
          },
          aoConfirmar: () => {
            despachar({ tipo: 'confirmar', hoje: hojeCivil(agora()) }, {
              tipo: 'celebracao',
            });
          },
          aoAdiar: () => {
            const resultado = despacharAcaoNoDeposito(armazenamento, cena, {
              tipo: 'adiar',
            });
            mostrarInicio(resultado.cena.estado, resultado.mensagem);
          },
        }),
        montarCartaoRitmoDeposito(resumo),
      ];
      const cartaoLivres = montarCartaoLivresDeposito(resumo, (valor) => {
        despachar({ tipo: 'selecionar', valor }, { tipo: 'valor', valor });
      });
      if (cartaoLivres !== null) {
        partes.push(cartaoLivres);
      }
      corpo.replaceChildren(...partes);

      if (foco !== null && foco.tipo === 'celebracao') {
        const aviso = corpo.querySelector<HTMLElement>('.deposito-erro');
        if (aviso !== null) {
          aviso.tabIndex = -1;
          aviso.focus();
          return;
        }
      }
      focar(foco);
    };

    const despachar = (acao: AcaoDeposito, foco: FocoDeposito | null): void => {
      const resultado = despacharAcaoNoDeposito(armazenamento, cena, acao);
      cena = resultado.cena;
      shell.atualizarMenu(cena.estado);
      renderizar(foco);
    };

    renderizar({ tipo: 'inicio' });
  };

  const mostrarCompartilhar = (estado: EstadoPersistido): void => {
    let esconderValorGuardado = false;
    const hoje = hojeCivil(agora());
    const suportaNativo = suportaCompartilhamentoDeArquivos();

    const botaoVoltar = criar('button', { type: 'button', class: 'botao-voltar' }, [
      'Voltar ao progresso',
    ]);
    botaoVoltar.addEventListener('click', () => {
      mostrarInicio(estado);
    });
    const seloModo = criar('span', { class: 'selo-modo' }, [
      estado.modo === '30' ? 'Desafio 30' : 'Desafio 365',
    ]);
    const titulo = criar('h1', { id: 'titulo-compartilhar', tabindex: '-1' }, [
      MENSAGENS_COMPARTILHAMENTO.titulo,
    ]);
    const cabecalho = criar('header', { class: 'cabecalho cabecalho-compartilhar' }, [
      botaoVoltar,
      criar('p', { class: 'marca' }, ['Desafio 365']),
      criar('div', { class: 'cabecalho-compartilhar__titulo' }, [titulo, seloModo]),
      criar('p', { class: 'apoio' }, [MENSAGENS_COMPARTILHAMENTO.apoio]),
    ]);

    const canvas = criar('canvas', {
      class: 'previa-imagem',
      width: String(LARGURA_IMAGEM_COMPARTILHAMENTO),
      height: String(ALTURA_IMAGEM_COMPARTILHAMENTO),
      role: 'img',
    });

    const opcaoEsconder = criar('input', {
      type: 'checkbox',
      id: 'esconder-valor-guardado',
      name: 'esconderValorGuardado',
    });
    const cartaoOpcoes = criar(
      'section',
      {
        class: 'cartao-compartilhar cartao-opcoes-compartilhar',
        'aria-labelledby': 'titulo-opcoes-compartilhar',
      },
      [
        criar('h2', { id: 'titulo-opcoes-compartilhar' }, [
          MENSAGENS_COMPARTILHAMENTO.tituloOpcoes,
        ]),
        criar('label', { class: 'opcao-esconder', for: 'esconder-valor-guardado' }, [
          opcaoEsconder,
          criar('span', { class: 'opcao-esconder__conteudo' }, [
            criar('span', { class: 'opcao-esconder__rotulo' }, [
              MENSAGENS_COMPARTILHAMENTO.esconderRotulo,
            ]),
            criar('span', { class: 'opcao-esconder__dica' }, [
              MENSAGENS_COMPARTILHAMENTO.esconderDica,
            ]),
          ]),
        ]),
      ],
    );

    const cartaoPrevia = criar(
      'section',
      {
        class: 'cartao-compartilhar cartao-previa-compartilhar',
        'aria-labelledby': 'titulo-previa-compartilhar',
      },
      [
        criar('h2', { id: 'titulo-previa-compartilhar' }, [
          MENSAGENS_COMPARTILHAMENTO.tituloPrevia,
        ]),
        criar('div', { class: 'moldura-previa' }, [canvas]),
        criar('p', { class: 'dica' }, [MENSAGENS_COMPARTILHAMENTO.legendaPrevia]),
      ],
    );

    const status = criar('p', {
      class: 'status-compartilhar',
      role: 'status',
      'aria-live': 'polite',
      hidden: true,
    });
    const botaoSalvar = criar(
      'button',
      {
        type: 'button',
        class: suportaNativo ? 'botao-secundario' : 'botao-principal',
      },
      [MENSAGENS_COMPARTILHAMENTO.botaoSalvar],
    );
    const botoesAcao: HTMLElement[] = [];
    let botaoCompartilharNativo: HTMLButtonElement | null = null;
    if (suportaNativo) {
      botaoCompartilharNativo = criar(
        'button',
        { type: 'button', class: 'botao-principal' },
        [MENSAGENS_COMPARTILHAMENTO.botaoCompartilhar],
      );
      botoesAcao.push(botaoCompartilharNativo);
    }
    botoesAcao.push(botaoSalvar);
    const conteudoAcoes: Array<Node | string> = [...botoesAcao];
    if (!suportaNativo) {
      conteudoAcoes.push(
        criar('p', { class: 'nota-compartilhamento' }, [
          MENSAGENS_COMPARTILHAMENTO.semCompartilhamentoNativo,
        ]),
      );
    }
    conteudoAcoes.push(status);
    const acoes = criar(
      'section',
      { class: 'acoes acoes-compartilhar', 'aria-label': 'Salvar e compartilhar' },
      conteudoAcoes,
    );

    const main = criar('main', { class: 'shell tela-compartilhar' }, [
      cabecalho,
      cartaoOpcoes,
      cartaoPrevia,
      acoes,
      criar('p', { class: 'dica' }, [MENSAGENS_COMPARTILHAMENTO.privacidade]),
      criar('p', { class: 'aviso-dinheiro' }, [MENSAGENS_COMPARTILHAMENTO.avisoDinheiro]),
    ]);
    const shell = criarShell({
      estadoInicial: estado,
      resumoInicial: montarResumo(estado, hoje),
      telaAtiva: 'compartilhar',
      obterHoje: () => hojeCivil(agora()),
      aoNavegar: navegar,
      conteudo: main,
    });
    montarTela([shell.elemento], shell.encerrar);
    window.scrollTo(0, 0);
    titulo.focus();

    const desenhar = (): void => {
      const dados = montarDadosCompartilhamento(estado, hoje, { esconderValorGuardado });
      desenharNoCanvasCompartilhamento(canvas, dados);
      canvas.setAttribute('aria-label', dados.rotuloAcessivel);
    };
    const mostrarStatus = (texto: string, atencao = false): void => {
      status.textContent = texto;
      status.hidden = false;
      status.className = atencao
        ? 'status-compartilhar status-compartilhar--atencao'
        : 'status-compartilhar';
    };
    const limparStatus = (): void => {
      status.textContent = '';
      status.hidden = true;
      status.className = 'status-compartilhar';
    };

    opcaoEsconder.addEventListener('change', () => {
      esconderValorGuardado = opcaoEsconder.checked;
      limparStatus();
      desenhar();
    });
    desenhar();

    const gerarArquivo = (): File | null => {
      try {
        return criarArquivoDoCanvasCompartilhamento(canvas);
      } catch {
        mostrarStatus(MENSAGENS_COMPARTILHAMENTO.falhaImagem, true);
        return null;
      }
    };

    botaoSalvar.addEventListener('click', () => {
      const arquivo = gerarArquivo();
      if (arquivo === null) {
        return;
      }
      try {
        const url = URL.createObjectURL(arquivo);
        const link = document.createElement('a');
        link.href = url;
        link.download = NOME_ARQUIVO_COMPARTILHAMENTO;
        link.rel = 'noopener';
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        mostrarStatus(MENSAGENS_COMPARTILHAMENTO.salva);
      } catch {
        mostrarStatus(MENSAGENS_COMPARTILHAMENTO.falhaImagem, true);
      }
    });

    if (botaoCompartilharNativo !== null) {
      const botaoNativo = botaoCompartilharNativo;
      botaoNativo.addEventListener('click', () => {
        const arquivo = gerarArquivo();
        if (arquivo === null) {
          return;
        }
        const tratarFalha = (erro: unknown): void => {
          const nome =
            erro !== null && typeof erro === 'object' && 'name' in erro
              ? String((erro as { name?: unknown }).name)
              : '';
          if (nome === 'AbortError') {
            return;
          }
          mostrarStatus(MENSAGENS_COMPARTILHAMENTO.falhaCompartilhamento, true);
        };
        try {
          navigator
            .share({
              files: [arquivo],
              title: TITULO_NATIVO_COMPARTILHAMENTO,
            })
            .then(() => {
              mostrarStatus(MENSAGENS_COMPARTILHAMENTO.compartilhada);
            })
            .catch(tratarFalha);
        } catch (erro) {
          tratarFalha(erro);
        }
      });
    }
  };

  const mostrarMedalhas = (estado: EstadoPersistido): void => {
    const resumo = montarResumo(estado, hojeCivil(agora()));
    const conteudo = montarConteudoMedalhas(resumo, () => {
      mostrarInicio(estado);
    });
    const shell = criarShell({
      estadoInicial: estado,
      resumoInicial: resumo,
      telaAtiva: 'medalhas',
      obterHoje: () => hojeCivil(agora()),
      aoNavegar: navegar,
      conteudo,
    });
    montarTela([shell.elemento], shell.encerrar);
    focarTitulo(conteudo);
    window.scrollTo(0, 0);
  };

  const mostrarBackup = (estado: EstadoPersistido): void => {
    const resumo = montarResumo(estado, hojeCivil(agora()));
    const conteudo = montarConteudoBackup(
      estado,
      armazenamento,
      (estadoImportado) => {
        mostrarInicio(estadoImportado, mensagemBackupImportado(estadoImportado.riscos.length));
      },
      () => {
        mostrarInicio(estado);
      },
    );
    const shell = criarShell({
      estadoInicial: estado,
      resumoInicial: resumo,
      telaAtiva: 'backup',
      obterHoje: () => hojeCivil(agora()),
      aoNavegar: navegar,
      conteudo,
    });
    montarTela([shell.elemento], shell.encerrar);
    focarTitulo(conteudo);
    window.scrollTo(0, 0);
  };

  const navegar = (destino: IdTelaApp, estado: EstadoPersistido): void => {
    switch (destino) {
      case 'inicio':
        mostrarInicio(estado);
        return;
      case 'grade':
        mostrarGrade(estado);
        return;
      case 'medalhas':
        mostrarMedalhas(estado);
        return;
      case 'compartilhar':
        mostrarCompartilhar(estado);
        return;
      case 'backup':
        mostrarBackup(estado);
        return;
    }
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

    const statusBackup = criar('p', {
      class: 'status-backup',
      role: 'status',
      'aria-live': 'polite',
      hidden: true,
    });
    const controlesImportacao = criarControlesImportacaoBackup(
      armazenamento,
      statusBackup,
      (estadoImportado) => {
        mostrarInicio(estadoImportado, mensagemBackupImportado(estadoImportado.riscos.length));
      },
      'botao-principal',
    );

    const cabecalho = criar('header', { class: 'cabecalho' }, [
      criar('p', { class: 'marca' }, ['Desafio 365']),
      criar('h1', {}, ['Vamos recuperar seu desafio']),
    ]);
    const cartao = criar('section', { class: 'card pilha' }, [
      criar('p', { class: 'texto-aviso' }, [leitura.mensagem]),
      criar('p', { class: 'dica' }, [MENSAGENS_BACKUP.orientacaoCorrompido]),
      controlesImportacao.botaoImportar,
      controlesImportacao.inputArquivo,
      controlesImportacao.confirmacao,
      statusBackup,
      botaoComecar,
      confirmacao,
      erroReset,
    ]);
    montarTela([criar('main', { class: 'shell tela-aviso' }, [cabecalho, cartao])]);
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
    montarTela([criar('main', { class: 'shell tela-aviso' }, [cabecalho, cartao])]);
  };

  mostrarConformeLeitura(carregarEstado(armazenamento));
}
