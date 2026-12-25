import { CONQUISTAS, avaliarConquistas } from '../domain/achievements';
import type { ConquistaAvaliada, IdConquista, UnidadeProgresso } from '../domain/achievements';
import { calcularNivel } from '../domain/level';
import type { ResumoNivel } from '../domain/level';
import { avaliarMissaoSemanal } from '../domain/mission';
import type { AvaliacaoMissao, Missao, SituacaoMissao, TipoMissao } from '../domain/mission';
import { calcularProgresso } from '../domain/progress';
import { calcularMediaRestante } from '../domain/resilience';
import type { MediaRestante } from '../domain/resilience';
import { calcularSequencia } from '../domain/streak';
import type { ResumoSequencia } from '../domain/streak';
import { sugerirValorHoje } from '../domain/suggestion';
import type { SugestaoDoDia } from '../domain/suggestion';
import type { DataCivil, ModoDesafio } from '../domain/types';
import { salvarEstado } from '../state/persistence';
import type { ArmazenamentoLocal, ResultadoGravacao } from '../state/persistence';
import type { EstadoPersistido, GamificacaoPersistida } from '../state/state';

/** O que a tela precisa saber sobre a missão avaliada. */
export interface ResumoMissao {
  readonly id: string;
  readonly tipo: TipoMissao;
  readonly titulo: string;
  readonly descricao: string;
  readonly dataInicio: DataCivil;
  readonly dataFinal: DataCivil;
  readonly meta: number;
  readonly progresso: number;
  readonly falta: number;
  readonly situacao: SituacaoMissao;
  readonly mensagem: string | null;
}

/** Medalha mais recente ou próxima medalha futura, sem inventar data de desbloqueio. */
export interface ResumoConquista {
  readonly tipo: 'recente' | 'proxima';
  readonly id: IdConquista;
  readonly nome: string;
  readonly descricao: string;
  readonly progressoAtual: number;
  readonly meta: number;
  readonly falta: number;
  readonly unidade: UnidadeProgresso;
}

/** Medalha do catálogo com situação e progresso, para a tela de Medalhas e o menu. */
export interface ResumoMedalha {
  readonly id: IdConquista;
  readonly nome: string;
  readonly descricao: string;
  readonly situacao: 'desbloqueada' | 'futura';
  readonly progressoAtual: number;
  readonly meta: number;
  readonly falta: number;
  readonly unidade: UnidadeProgresso;
}

/**
 * Retrato testável da tela inicial de progresso. Todos os números vêm das lógicas
 * aprovadas nas issues #3 a #8; nenhum total gigante do modo é exposto.
 */
export interface ResumoProgresso {
  readonly modo: ModoDesafio;
  readonly nomeModo: string;
  readonly dataInicio: DataCivil;
  readonly dataFinal: DataCivil;
  readonly guardado: number;
  readonly percentual: number;
  readonly quantidadeRiscada: number;
  readonly quantidadeTotal: number;
  readonly sugestao: SugestaoDoDia | null;
  readonly sugestaoIndisponivel: boolean;
  readonly media: MediaRestante | null;
  readonly sequencia: ResumoSequencia | null;
  readonly avisoCongelamento: string | null;
  readonly nivel: ResumoNivel;
  readonly missao: ResumoMissao | null;
  readonly motivoSemMissao: 'sem-valores-livres' | null;
  readonly conquista: ResumoConquista | null;
  readonly todasConquistas: boolean;
  readonly medalhas: readonly ResumoMedalha[];
  readonly medalhasDesbloqueadas: number;
  readonly totalMedalhas: number;
}

/** Resultado da sincronização mínima ao abrir a tela, sem gravar nada por conta própria. */
export interface ResultadoSincronizacao {
  readonly estado: EstadoPersistido;
  readonly mudou: boolean;
  readonly resumo: ResumoProgresso;
}

/** Resultado da sincronização já gravada quando houve mudança real. */
export interface ResultadoAplicacao {
  readonly estado: EstadoPersistido;
  readonly resumo: ResumoProgresso;
  /** Null quando nada mudou e o armazenamento não foi tocado. */
  readonly gravacao: ResultadoGravacao | null;
}

function comGamificacao(
  estado: EstadoPersistido,
  mudancas: Partial<GamificacaoPersistida>,
): EstadoPersistido {
  return {
    ...estado,
    gamificacao: {
      ...estado.gamificacao,
      ...mudancas,
    },
  };
}

function mediaRestanteDe(estado: EstadoPersistido, hoje: DataCivil): number {
  const media = calcularMediaRestante(estado, hoje, estado.dataFinalDesafio);
  return media.ok && media.media.mediaRestante !== null ? media.media.mediaRestante : 0;
}

function avaliarMissaoAtual(
  estado: EstadoPersistido,
  hoje: DataCivil,
): AvaliacaoMissao | null {
  const resultado = avaliarMissaoSemanal({
    estado,
    hoje,
    dataInicio: estado.gamificacao.dataInicioMissaoAtual ?? hoje,
    diasDePagamento: estado.diasDePagamento,
    mediaRestante: mediaRestanteDe(estado, hoje),
    missoesEncerradas: estado.gamificacao.missoesEncerradas,
    missoesCumpridas: estado.gamificacao.missoesCumpridas,
    idsMissoesCumpridas: estado.gamificacao.idsMissoesCumpridas,
  });
  return resultado.ok ? resultado.avaliacao : null;
}

function resumirMissao(avaliacao: AvaliacaoMissao): ResumoMissao | null {
  const missao: Missao | null = avaliacao.missao;
  if (missao === null) {
    return null;
  }
  return {
    id: missao.id,
    tipo: missao.tipo,
    titulo: missao.titulo,
    descricao: missao.descricao,
    dataInicio: missao.dataInicio,
    dataFinal: missao.dataFinal,
    meta: missao.meta,
    progresso: missao.progresso,
    falta: missao.falta,
    situacao: missao.situacao,
    mensagem: avaliacao.mensagem,
  };
}

function resumirConquista(
  item: ConquistaAvaliada,
  tipo: 'recente' | 'proxima',
): ResumoConquista {
  return {
    tipo,
    id: item.id,
    nome: item.nome,
    descricao: item.descricao,
    progressoAtual: item.progressoAtual,
    meta: item.meta,
    falta: item.falta,
    unidade: item.unidade,
  };
}

/**
 * Escolhe a medalha mais recente pela ordem em que foi desbloqueada (fim da lista
 * salva). Sem nenhuma desbloqueada, mostra a primeira futura com progresso e falta.
 * Não inventa data de desbloqueio.
 */
function escolherConquista(
  conquistas: readonly ConquistaAvaliada[],
  idsDesbloqueados: readonly IdConquista[],
): ResumoConquista | null {
  const porId = new Map(conquistas.map((item) => [item.id, item] as const));
  const ultimoId = idsDesbloqueados[idsDesbloqueados.length - 1];
  if (ultimoId !== undefined) {
    const recente = porId.get(ultimoId);
    if (recente && recente.situacao === 'desbloqueada') {
      return resumirConquista(recente, 'recente');
    }
  }

  // Fallback defensivo: se a lista salva não veio, usa a última desbloqueada do catálogo.
  const ultimaDesbloqueada = [...conquistas]
    .reverse()
    .find((item) => item.situacao === 'desbloqueada');
  if (ultimaDesbloqueada) {
    return resumirConquista(ultimaDesbloqueada, 'recente');
  }

  const proxima = conquistas.find((item) => item.situacao === 'futura');
  return proxima ? resumirConquista(proxima, 'proxima') : null;
}

/**
 * Monta o resumo da tela de progresso a partir do estado persistido e da data de hoje.
 * Pura: não grava, não altera riscos e não recalcula regras fora das lógicas aprovadas.
 */
export function montarResumo(
  estado: EstadoPersistido,
  hoje: DataCivil,
  avisoCongelamento: string | null = null,
): ResumoProgresso {
  const progresso = calcularProgresso(estado);
  const sugestao = sugerirValorHoje({
    estado,
    hoje,
    diasDePagamento: estado.diasDePagamento,
    sinal: 'normal',
  });
  const media = calcularMediaRestante(estado, hoje, estado.dataFinalDesafio);
  const sequencia = calcularSequencia(estado, hoje);
  const nivel = calcularNivel(estado);
  const avaliacaoMissao = avaliarMissaoAtual(estado, hoje);
  const conquistas = avaliarConquistas({
    estado,
    hoje,
    missoesCumpridas: estado.gamificacao.missoesCumpridas,
    depositosSobrou: estado.gamificacao.depositosSobrou,
    recordeAnterior: estado.gamificacao.recordeAnterior ?? undefined,
    idsDesbloqueados: estado.gamificacao.idsConquistasDesbloqueadas,
  });

  const conquista = conquistas.ok
    ? escolherConquista(
        conquistas.avaliacao.conquistas,
        estado.gamificacao.idsConquistasDesbloqueadas,
      )
    : null;
  const medalhas: ResumoMedalha[] = conquistas.ok
    ? conquistas.avaliacao.conquistas.map((item) => ({
        id: item.id,
        nome: item.nome,
        descricao: item.descricao,
        situacao: item.situacao,
        progressoAtual: item.progressoAtual,
        meta: item.meta,
        falta: item.falta,
        unidade: item.unidade,
      }))
    : [];

  return {
    modo: estado.modo,
    nomeModo: estado.modo === '30' ? 'Desafio 30' : 'Desafio 365',
    dataInicio: estado.dataInicioDesafio,
    dataFinal: estado.dataFinalDesafio,
    guardado: progresso.guardado,
    percentual: progresso.percentual,
    quantidadeRiscada: progresso.quantidadeRiscada,
    quantidadeTotal: progresso.quantidadeTotal,
    sugestao: sugestao.ok ? sugestao.sugestao : null,
    sugestaoIndisponivel: !sugestao.ok,
    media: media.ok ? media.media : null,
    sequencia: sequencia.ok ? sequencia.sequencia : null,
    avisoCongelamento,
    nivel,
    missao: avaliacaoMissao ? resumirMissao(avaliacaoMissao) : null,
    motivoSemMissao: avaliacaoMissao ? avaliacaoMissao.motivoSemMissao : null,
    conquista,
    todasConquistas: conquistas.ok
      ? conquistas.avaliacao.conquistas.every((item) => item.situacao === 'desbloqueada')
      : false,
    medalhas,
    medalhasDesbloqueadas: medalhas.filter((item) => item.situacao === 'desbloqueada').length,
    totalMedalhas: CONQUISTAS.length,
  };
}

/**
 * Sincronização mínima de gamificação ao abrir a tela de progresso:
 * - Sem início de missão salvo, começa a missão hoje.
 * - Missão cumprida registra "Missão cumprida" uma única vez (idempotente).
 * - Missão expirada fecha uma única vez, incrementa as encerradas e começa uma nova.
 * - Conquistas novas entram no fim da lista uma única vez; desbloqueadas nunca religam.
 * - O primeiro recorde vira base para "Novo recorde" (sem inventar recorde anterior).
 * - Aviso de congelamento só aparece uma vez por dia e mensagem, e fica registrado.
 *
 * Pura: devolve o estado novo e diz se algo mudou; quem chama decide gravar.
 */
export function sincronizarEresumir(
  estado: EstadoPersistido,
  hoje: DataCivil,
): ResultadoSincronizacao {
  let atual = estado;
  let mudou = false;

  // Base do recorde para "Novo recorde": sem ela, a conquista fica futura visível.
  const sequenciaInicial = calcularSequencia(atual, hoje);
  if (sequenciaInicial.ok && atual.gamificacao.recordeAnterior === null) {
    atual = comGamificacao(atual, {
      recordeAnterior: sequenciaInicial.sequencia.recorde,
    });
    mudou = true;
  }

  // Missão sem data de início salva começa hoje.
  if (atual.gamificacao.dataInicioMissaoAtual === null) {
    atual = comGamificacao(atual, { dataInicioMissaoAtual: hoje });
    mudou = true;
  }

  // Registra cumprimento ou fecha missão expirada, cada um uma única vez.
  let avaliacaoMissao = avaliarMissaoAtual(atual, hoje);
  for (let passo = 0; passo < 2 && avaliacaoMissao !== null; passo += 1) {
    const missao = avaliacaoMissao.missao;
    if (missao?.situacao === 'cumprida') {
      const registro = avaliacaoMissao.registroConquista;
      if (registro) {
        // O contador nunca fica abaixo das missões já registradas na lista de ids.
        const missoesCumpridas = Math.max(
          registro.missoesCumpridas,
          registro.idsMissoesCumpridas.length,
        );
        if (!registro.jaRegistrada || missoesCumpridas !== atual.gamificacao.missoesCumpridas) {
          atual = comGamificacao(atual, {
            missoesCumpridas,
            idsMissoesCumpridas: registro.idsMissoesCumpridas,
          });
          mudou = true;
        }
      }
      break;
    }
    if (missao?.situacao === 'expirada') {
      atual = comGamificacao(atual, {
        missoesEncerradas: atual.gamificacao.missoesEncerradas + 1,
        dataInicioMissaoAtual: hoje,
      });
      mudou = true;
      avaliacaoMissao = avaliarMissaoAtual(atual, hoje);
      continue;
    }
    break;
  }

  // Conquistas novas: entram no fim da lista, preservando a ordem de desbloqueio.
  const conquistas = avaliarConquistas({
    estado: atual,
    hoje,
    missoesCumpridas: atual.gamificacao.missoesCumpridas,
    depositosSobrou: atual.gamificacao.depositosSobrou,
    recordeAnterior: atual.gamificacao.recordeAnterior ?? undefined,
    idsDesbloqueados: atual.gamificacao.idsConquistasDesbloqueadas,
  });
  if (conquistas.ok && conquistas.avaliacao.novas.length > 0) {
    const idsAtuais = atual.gamificacao.idsConquistasDesbloqueadas;
    const novos = conquistas.avaliacao.novas
      .map((item) => item.id)
      .filter((id) => !idsAtuais.includes(id));
    if (novos.length > 0) {
      atual = comGamificacao(atual, {
        idsConquistasDesbloqueadas: [...idsAtuais, ...novos],
      });
      mudou = true;
    }
  }

  // Aviso de congelamento: registra e mostra uma única vez para a mesma data e mensagem.
  const sequencia = calcularSequencia(atual, hoje);
  let avisoCongelamento: string | null = null;
  if (sequencia.ok && sequencia.sequencia.aviso !== null) {
    const aviso = sequencia.sequencia.aviso;
    const registro = atual.gamificacao.ultimoAvisoCongelamento;
    const jaMostrado = registro !== null && registro.mensagem === aviso;
    if (!jaMostrado) {
      avisoCongelamento = aviso;
      atual = comGamificacao(atual, {
        ultimoAvisoCongelamento: { data: hoje, mensagem: aviso },
      });
      mudou = true;
    }
  }

  return {
    estado: atual,
    mudou,
    resumo: montarResumo(atual, hoje, avisoCongelamento),
  };
}

/**
 * Sincroniza e só grava quando algo mudou de fato. Reabrir sem mudanças não
 * reescreve o armazenamento nem altera riscos, guardado, sequência ou recorde.
 */
export function aplicarSincronizacao(
  armazenamento: ArmazenamentoLocal,
  estado: EstadoPersistido,
  hoje: DataCivil,
): ResultadoAplicacao {
  const sincronizacao = sincronizarEresumir(estado, hoje);
  const gravacao = sincronizacao.mudou
    ? salvarEstado(armazenamento, sincronizacao.estado)
    : null;
  return {
    estado: sincronizacao.estado,
    resumo: sincronizacao.resumo,
    gravacao,
  };
}
