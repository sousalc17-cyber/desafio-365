import type { IdConquista, UnidadeProgresso } from '../domain/achievements';
import { gerarValores } from '../domain/grid';
import { MARCOS_DE_NIVEL } from '../domain/level';
import { formatarReais } from '../domain/money';
import type { DataCivil, ModoDesafio } from '../domain/types';
import type { EstadoPersistido } from '../state/state';
import { montarResumo } from './resumoProgresso';
import type { ResumoConquista } from './resumoProgresso';

/** Nome do arquivo PNG gerado no aparelho. */
export const NOME_ARQUIVO_COMPARTILHAMENTO = 'desafio-365-progresso.png';

/** Título enviado junto com a imagem no compartilhamento nativo. */
export const TITULO_NATIVO_COMPARTILHAMENTO = 'Meu progresso no Desafio 365';

/** Rodapé discreto da imagem: marca e fato de que o dinheiro fica com a pessoa. */
export const RODAPE_COMPARTILHAMENTO = 'Desafio 365 · o dinheiro fica na minha conta';

/** Textos da tela de compartilhar e da imagem, no tom do README. */
export const MENSAGENS_COMPARTILHAMENTO = Object.freeze({
  titulo: 'Compartilhar progresso',
  apoio: 'Gere uma imagem vertical do seu progresso no formato de stories.',
  tituloOpcoes: 'O que aparece na imagem',
  esconderRotulo: 'Esconder o valor guardado em reais',
  esconderDica: 'A imagem mantém porcentagem, sequência, nível e medalha.',
  tituloPrevia: 'Prévia da imagem',
  legendaPrevia: 'Formato vertical de stories. A imagem é gerada neste aparelho.',
  botaoSalvar: 'Salvar imagem',
  botaoCompartilhar: 'Compartilhar imagem',
  salva: 'Imagem salva. Agora você pode enviar por onde quiser.',
  compartilhada: 'Pronto. Você concluiu o compartilhamento.',
  semCompartilhamentoNativo:
    'Este navegador não oferece compartilhamento direto. Salve a imagem e envie por onde quiser.',
  falhaCompartilhamento:
    'Não foi possível abrir o compartilhamento agora. Salve a imagem e envie por onde quiser.',
  falhaImagem: 'Não conseguimos gerar a imagem agora. Tente de novo em outro momento.',
  privacidade: 'A imagem é gerada neste aparelho. Nada é enviado sem você escolher.',
  avisoDinheiro:
    'Este aplicativo não guarda seu dinheiro, não faz pagamentos e não é banco. O depósito você faz na sua conta ou cofrinho.',
});

/** Opção visível da tela antes de salvar ou compartilhar. */
export interface OpcoesCompartilhamento {
  /** Quando true, a imagem não mostra nenhum valor em reais. */
  readonly esconderValorGuardado: boolean;
}

export interface CelulaCompartilhamento {
  readonly valor: number;
  readonly riscado: boolean;
}

export interface SequenciaCompartilhamento {
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade: string;
  readonly detalhe: string;
}

export interface NivelCompartilhamento {
  readonly rotulo: string;
  readonly valor: string;
  readonly unidade: string;
  readonly detalhe: string;
}

export interface MedalhaCompartilhamento {
  readonly rotulo: string;
  readonly nome: string;
  readonly detalhe: string | null;
}

/** Retrato testável da imagem vertical de progresso, sem DOM e sem canvas. */
export interface DadosCompartilhamento {
  readonly modo: ModoDesafio;
  readonly nomeModo: string;
  readonly apelido: string | null;
  readonly sobretitulo: string | null;
  readonly titulo: string;
  readonly percentual: number;
  readonly percentualTexto: string;
  readonly contagemTexto: string;
  /** Texto do valor guardado, ou null quando a imagem está sem reais. */
  readonly valorGuardado: string | null;
  readonly grade: {
    readonly colunas: number;
    readonly linhas: number;
    readonly mostrarNumeros: boolean;
    readonly celulas: readonly CelulaCompartilhamento[];
  };
  readonly sequencia: SequenciaCompartilhamento;
  readonly nivel: NivelCompartilhamento;
  readonly medalha: MedalhaCompartilhamento;
  readonly rodape: string;
  readonly rotuloAcessivel: string;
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
      return pluralizar(quantidade, 'real', 'reais');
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

function contemValorMonetario(texto: string): boolean {
  return /R\$|\breais?\b/i.test(texto);
}

const NOMES_MEDALHA_SEM_VALOR: Partial<Record<IdConquista, string>> = {
  'primeiro-cem-reais': 'Primeiro marco em dinheiro',
  'primeiro-quinhentos-reais': 'Primeiro marco em dinheiro',
};

function removerFrasesMonetarias(texto: string): string | null {
  const frases = texto
    .split(/(?<=[.!?])\s+/)
    .map((frase) => frase.trim())
    .filter((frase) => frase.length > 0 && !contemValorMonetario(frase));
  return frases.length > 0 ? frases.join(' ') : null;
}

function nomeMedalhaSemValor(conquista: ResumoConquista): string {
  const nome = NOMES_MEDALHA_SEM_VALOR[conquista.id];
  if (nome !== undefined) {
    return nome;
  }
  const limpo = conquista.nome.replace(/R\$\s*[\d.]+/g, '').replace(/\s+/g, ' ').trim();
  return limpo.length > 0 ? limpo : 'Marco em dinheiro';
}

function montarMedalha(
  resumo: ReturnType<typeof montarResumo>,
  esconderValorGuardado: boolean,
): MedalhaCompartilhamento {
  const conquista = resumo.conquista;
  if (conquista === null) {
    return {
      rotulo: 'Medalhas',
      nome: resumo.todasConquistas
        ? 'Todas as medalhas desbloqueadas'
        : 'As medalhas aparecem conforme você avança.',
      detalhe: null,
    };
  }

  const rotulo = conquista.tipo === 'recente' ? 'Medalha mais recente' : 'Próxima medalha';
  const sensivel =
    esconderValorGuardado &&
    (conquista.unidade === 'reais' ||
      contemValorMonetario(conquista.nome) ||
      contemValorMonetario(conquista.descricao));

  if (sensivel) {
    const nome = nomeMedalhaSemValor(conquista);
    if (conquista.tipo === 'recente') {
      return { rotulo, nome, detalhe: removerFrasesMonetarias(conquista.descricao) };
    }
    return { rotulo, nome, detalhe: 'Aparece conforme você avança.' };
  }

  if (conquista.tipo === 'recente') {
    return { rotulo, nome: conquista.nome, detalhe: conquista.descricao };
  }
  return {
    rotulo,
    nome: conquista.nome,
    detalhe: `${formatarProgressoConquista(conquista)} · ${fraseFaltaConquista(conquista)}`,
  };
}

function montarSequencia(resumo: ReturnType<typeof montarResumo>): SequenciaCompartilhamento {
  const sequencia = resumo.sequencia;
  const atual = sequencia?.sequenciaAtual ?? 0;
  const recorde = sequencia?.recorde ?? 0;
  return {
    rotulo: 'Sequência',
    valor: String(atual),
    unidade: pluralizar(atual, 'dia seguido', 'dias seguidos'),
    detalhe: `Recorde: ${recorde} ${pluralizar(recorde, 'dia', 'dias')}`,
  };
}

function montarNivel(resumo: ReturnType<typeof montarResumo>): NivelCompartilhamento {
  const nivel = resumo.nivel;
  const total = MARCOS_DE_NIVEL.length;
  let detalhe: string;
  if (nivel.proximoNivel === null || nivel.valoresParaProximoNivel === null) {
    detalhe = 'Nível máximo alcançado.';
  } else {
    const valores = nivel.valoresParaProximoNivel;
    const verbo = valores === 1 ? 'Falta' : 'Faltam';
    detalhe = `${verbo} ${valores} ${pluralizar(valores, 'valor', 'valores')} para o nível ${nivel.proximoNivel}.`;
  }
  return {
    rotulo: 'Nível',
    valor: String(nivel.nivel),
    unidade: `de ${total}`,
    detalhe,
  };
}

/**
 * Monta os dados da imagem vertical de progresso a partir do estado salvo.
 * Pura: não grava, não altera o estado e não depende do navegador.
 */
export function montarDadosCompartilhamento(
  estado: EstadoPersistido,
  hoje: DataCivil,
  opcoes: OpcoesCompartilhamento = { esconderValorGuardado: false },
): DadosCompartilhamento {
  const esconder = opcoes.esconderValorGuardado;
  const resumo = montarResumo(estado, hoje);
  const apelidoLimpo = estado.apelido.trim().replace(/\s+/g, ' ');
  const apelido = apelidoLimpo.length > 0 ? apelidoLimpo : null;
  const sobretitulo = apelido !== null ? 'Progresso de' : null;
  const titulo = apelido ?? 'Meu progresso';

  const percentualTexto = formatarPercentual(resumo.percentual);
  const contagemTexto = `${resumo.quantidadeRiscada} de ${resumo.quantidadeTotal} valores`;
  const valorGuardado = esconder
    ? null
    : `${formatarReais(resumo.guardado)} ${pluralizar(resumo.guardado, 'guardado', 'guardados')}`;

  const colunas = estado.modo === '30' ? 10 : 31;
  const riscados = new Set(estado.riscos.map((risco) => risco.valor));
  const celulas: CelulaCompartilhamento[] = gerarValores(estado.modo).map((valor) => ({
    valor,
    riscado: riscados.has(valor),
  }));
  const linhas = Math.ceil(celulas.length / colunas);

  const sequencia = montarSequencia(resumo);
  const nivel = montarNivel(resumo);
  const medalha = montarMedalha(resumo, esconder);

  const partes = [
    `Progresso no ${resumo.nomeModo}`,
    apelido !== null ? `Progresso de ${apelido}` : titulo,
    `${percentualTexto} da grade`,
    contagemTexto,
    valorGuardado ?? 'Valor guardado oculto',
    `Sequência: ${sequencia.valor} ${sequencia.unidade}, ${sequencia.detalhe}`,
    `Nível ${nivel.valor} ${nivel.unidade}, ${nivel.detalhe.replace(/\.$/, '')}`,
    `${medalha.rotulo}: ${medalha.nome}${
      medalha.detalhe !== null ? `, ${medalha.detalhe.replace(/\.$/, '')}` : ''
    }`,
  ];
  const rotuloAcessivel = `${partes.join('. ')}.`;

  return {
    modo: estado.modo,
    nomeModo: resumo.nomeModo,
    apelido,
    sobretitulo,
    titulo,
    percentual: resumo.percentual,
    percentualTexto,
    contagemTexto,
    valorGuardado,
    grade: {
      colunas,
      linhas,
      mostrarNumeros: estado.modo === '30' && !esconder,
      celulas,
    },
    sequencia,
    nivel,
    medalha,
    rodape: RODAPE_COMPARTILHAMENTO,
    rotuloAcessivel,
  };
}

/** Todos os textos visíveis da imagem e da prévia, para conferir tom, glossário e privacidade. */
export function textosDoCompartilhamento(dados: DadosCompartilhamento): readonly string[] {
  const textos: string[] = [
    dados.nomeModo,
    dados.titulo,
    dados.percentualTexto,
    dados.contagemTexto,
    dados.sequencia.rotulo,
    dados.sequencia.valor,
    dados.sequencia.unidade,
    dados.sequencia.detalhe,
    dados.nivel.rotulo,
    dados.nivel.valor,
    dados.nivel.unidade,
    dados.nivel.detalhe,
    dados.medalha.rotulo,
    dados.medalha.nome,
    dados.rodape,
    dados.rotuloAcessivel,
  ];
  if (dados.sobretitulo !== null) {
    textos.push(dados.sobretitulo);
  }
  if (dados.valorGuardado !== null) {
    textos.push(dados.valorGuardado);
  }
  if (dados.medalha.detalhe !== null) {
    textos.push(dados.medalha.detalhe);
  }
  return textos;
}

/**
 * Quebra um texto em linhas que cabem na largura máxima, sem cortar palavras.
 * Pura: recebe a função de medição (canvas no navegador ou falsa nos testes).
 */
export function quebrarTexto(
  texto: string,
  larguraMaxima: number,
  medir: (linha: string) => number,
): readonly string[] {
  const palavras = texto.trim().split(/\s+/).filter((palavra) => palavra.length > 0);
  if (palavras.length === 0) {
    return [];
  }
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of palavras) {
    const tentativa = atual.length === 0 ? palavra : `${atual} ${palavra}`;
    if (atual.length === 0 || medir(tentativa) <= larguraMaxima) {
      atual = tentativa;
    } else {
      linhas.push(atual);
      atual = palavra;
    }
  }
  if (atual.length > 0) {
    linhas.push(atual);
  }
  return linhas;
}
