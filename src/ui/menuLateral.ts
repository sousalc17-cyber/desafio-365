import type { EstadoPersistido } from '../state/state';
import type { ResumoProgresso } from './resumoProgresso';

/** Telas navegáveis pelo menu lateral. */
export type IdTelaApp = 'inicio' | 'grade' | 'medalhas' | 'compartilhar' | 'backup';

/** Perfil exibido no topo da sidebar, com fallbacks gentis para estados antigos. */
export interface PerfilExibicao {
  readonly nome: string;
  readonly apelido: string | null;
  readonly arroba: string | null;
  readonly iniciais: string;
}

/** Item da lista do menu no molde ícone + nome + contador + seta. */
export interface ItemMenu {
  readonly id: IdTelaApp;
  readonly rotulo: string;
  readonly contador: string | null;
  /** Texto curto de algo em aberto (ex.: missão da semana), sem tom de cobrança. */
  readonly badge: string | null;
  readonly ativo: boolean;
}

export interface MenuLateral {
  readonly perfil: PerfilExibicao;
  readonly itens: readonly ItemMenu[];
}

/** Nome de exibição quando a pessoa ainda não preencheu nome nem apelido. */
export const NOME_PERFIL_PADRAO = 'Meu desafio';

/** Iniciais usadas no avatar quando não há nome nem apelido. */
export const INICIAIS_PERFIL_PADRAO = 'D3';

/** Rótulos fixos dos cinco itens do menu lateral. */
export const ROTULOS_MENU: Readonly<Record<IdTelaApp, string>> = Object.freeze({
  inicio: 'Início',
  grade: 'Grade de valores',
  medalhas: 'Medalhas',
  compartilhar: 'Compartilhar progresso',
  backup: 'Backup',
});

const ORDEM_MENU: readonly IdTelaApp[] = Object.freeze([
  'inicio',
  'grade',
  'medalhas',
  'compartilhar',
  'backup',
]);

function iniciaisDe(texto: string): string {
  const palavras = texto.trim().split(/\s+/).filter((palavra) => palavra.length > 0);
  if (palavras.length === 0) {
    return '';
  }
  const primeira = Array.from(palavras[0] ?? '')[0] ?? '';
  const ultima = Array.from(palavras[palavras.length - 1] ?? '')[0] ?? '';
  return (palavras.length === 1 ? primeira : `${primeira}${ultima}`).toLocaleUpperCase('pt-BR');
}

/**
 * Monta a exibição do perfil sem inventar dados: nome vazio usa o apelido como
 * nome (sem repetir a linha do apelido); arroba ganha o @ na frente; iniciais
 * vêm do nome ou do apelido, com "D3" quando não há nenhum dos dois.
 */
export function montarPerfil(
  perfil: Pick<EstadoPersistido, 'nome' | 'apelido' | 'arroba'>,
): PerfilExibicao {
  const nomeLimpo = perfil.nome.trim();
  const apelidoLimpo = perfil.apelido.trim();
  const arrobaLimpa = perfil.arroba.trim().replace(/^@+/, '');

  const nome = nomeLimpo.length > 0 ? nomeLimpo : apelidoLimpo || NOME_PERFIL_PADRAO;
  // O apelido é o nickname do perfil; só não vira linha repetida quando é igual ao nome.
  const apelido =
    apelidoLimpo.length > 0 && apelidoLimpo !== nome ? apelidoLimpo : null;
  const arroba = arrobaLimpa.length > 0 ? `@${arrobaLimpa}` : null;
  const baseIniciais = nomeLimpo.length > 0 ? nomeLimpo : apelidoLimpo;
  const iniciais = iniciaisDe(baseIniciais) || INICIAIS_PERFIL_PADRAO;

  return { nome, apelido, arroba, iniciais };
}

function formatarPercentual(valor: number): string {
  return `${String(valor).replace('.', ',')}%`;
}

function missaoAberta(resumo: ResumoProgresso): boolean {
  const missao = resumo.missao;
  if (missao === null || missao.falta <= 0) {
    return false;
  }
  return missao.situacao === 'aguardando' || missao.situacao === 'em-andamento';
}

function contadorDoItem(id: IdTelaApp, resumo: ResumoProgresso): string | null {
  switch (id) {
    case 'inicio':
      return formatarPercentual(resumo.percentual);
    case 'grade':
      return `${resumo.quantidadeRiscada} de ${resumo.quantidadeTotal}`;
    case 'medalhas':
      return `${resumo.medalhasDesbloqueadas} de ${resumo.totalMedalhas}`;
    case 'compartilhar':
    case 'backup':
      return null;
  }
}

/**
 * Retrato testável do menu lateral: perfil, itens na ordem fixa, contadores
 * que ajudam a bater o olho e badge discreto quando a missão da semana está aberta.
 */
export function montarMenuLateral(
  estado: EstadoPersistido,
  resumo: ResumoProgresso,
  telaAtiva: IdTelaApp,
): MenuLateral {
  const badgeInicio = missaoAberta(resumo) ? 'Missão aberta' : null;
  const itens: ItemMenu[] = ORDEM_MENU.map((id) => ({
    id,
    rotulo: ROTULOS_MENU[id],
    contador: contadorDoItem(id, resumo),
    badge: id === 'inicio' ? badgeInicio : null,
    ativo: id === telaAtiva,
  }));
  return {
    perfil: montarPerfil(estado),
    itens,
  };
}
