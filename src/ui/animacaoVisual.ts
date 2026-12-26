import { formatarReais } from '../domain/money';

/** Paleta quente da celebração (laranja, ouro, terracota, tinta e pêssego). */
export const CORES_FESTA: readonly string[] = Object.freeze([
  '#ee6c2f',
  '#f0b429',
  '#a83a17',
  '#232d28',
  '#f7d3bf',
]);

const COR_MOEDA = '#f0b429';
const COR_BORDA_MOEDA = '#9a5b12';
const COR_BRILHO_MOEDA = 'rgba(255, 253, 248, 0.78)';

export type IntensidadeFesta = 'leve' | 'medalha';
export type TipoParticulaFesta = 'confete' | 'moeda';

/** Partícula pronta para a animação de celebração (confete ou moeda). */
export interface ParticulaFesta {
  readonly tipo: TipoParticulaFesta;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly rotacao: number;
  readonly giro: number;
  readonly largura: number;
  readonly altura: number;
  readonly cor: string;
  /** Tempo de vida em segundos. */
  readonly vida: number;
  /** Atraso inicial em segundos. */
  readonly atraso: number;
  readonly oscilacao: number;
}

export interface EntradaParticulasFesta {
  readonly largura: number;
  readonly altura: number;
  readonly origemX: number;
  readonly origemY: number;
  readonly intensidade: IntensidadeFesta;
  readonly aleatorio?: () => number;
}

const QUANTIDADES_FESTA: Readonly<
  Record<IntensidadeFesta, { readonly confetes: number; readonly moedas: number }>
> = Object.freeze({
  leve: Object.freeze({ confetes: 30, moedas: 8 }),
  medalha: Object.freeze({ confetes: 68, moedas: 16 }),
});

function entre(aleatorio: () => number, minimo: number, maximo: number): number {
  return minimo + (maximo - minimo) * aleatorio();
}

/** Easing cúbico de saída para o número do saldo e para o anel. */
export function interpolarNumero(inicio: number, fim: number, avanco: number): number {
  const limitado = Math.max(0, Math.min(1, Number.isFinite(avanco) ? avanco : 0));
  const suavizado = 1 - Math.pow(1 - limitado, 3);
  return Math.round(inicio + (fim - inicio) * suavizado);
}

/**
 * Consulta `prefers-reduced-motion` no navegador. Aceita uma consulta injetada
 * para deixar a decisão testável fora do DOM.
 */
export function prefereMovimentoReduzido(
  consulta: (media: string) => { readonly matches: boolean } = (media) => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return { matches: false };
    }
    return window.matchMedia(media);
  },
): boolean {
  return consulta('(prefers-reduced-motion: reduce)').matches === true;
}

/**
 * Cria as partículas da celebração: confetes coloridos e moedas douradas
 * saindo do topo do cartão de celebração para cima e para os lados.
 * Pura: a mesma sequência de números aleatórios produz sempre o mesmo resultado.
 */
export function criarParticulasFesta(entrada: EntradaParticulasFesta): ParticulaFesta[] {
  const aleatorio = entrada.aleatorio ?? Math.random;
  const quantidades = QUANTIDADES_FESTA[entrada.intensidade];
  const escala = Math.max(0.75, Math.min(1.25, entrada.largura / 420));
  const particulas: ParticulaFesta[] = [];

  for (let indice = 0; indice < quantidades.confetes; indice += 1) {
    const angulo = entre(aleatorio, -Math.PI * 0.92, -Math.PI * 0.08);
    const velocidade = entre(aleatorio, 260, 640) * escala;
    const cor = CORES_FESTA[Math.floor(aleatorio() * CORES_FESTA.length)] ?? CORES_FESTA[0] ?? '#ee6c2f';
    particulas.push({
      tipo: 'confete',
      x: entrada.origemX + entre(aleatorio, -10, 10),
      y: entrada.origemY + entre(aleatorio, -6, 6),
      vx: Math.cos(angulo) * velocidade,
      vy: Math.sin(angulo) * velocidade,
      rotacao: entre(aleatorio, -Math.PI, Math.PI),
      giro: entre(aleatorio, -12, 12),
      largura: entre(aleatorio, 5, 9),
      altura: entre(aleatorio, 8, 14),
      cor,
      vida: entre(aleatorio, 1.15, 1.85),
      atraso: entre(aleatorio, 0, 0.12),
      oscilacao: entre(aleatorio, 0, Math.PI * 2),
    });
  }

  for (let indice = 0; indice < quantidades.moedas; indice += 1) {
    const angulo = entre(aleatorio, -Math.PI * 0.86, -Math.PI * 0.14);
    const velocidade = entre(aleatorio, 330, 620) * escala;
    const diametro = entre(aleatorio, 14, 22) * Math.min(1.1, escala);
    particulas.push({
      tipo: 'moeda',
      x: entrada.origemX + entre(aleatorio, -14, 14),
      y: entrada.origemY + entre(aleatorio, -4, 6),
      vx: Math.cos(angulo) * velocidade,
      vy: Math.sin(angulo) * velocidade,
      rotacao: entre(aleatorio, -Math.PI, Math.PI),
      giro: entre(aleatorio, -9, 9),
      largura: diametro,
      altura: diametro,
      cor: COR_MOEDA,
      vida: entre(aleatorio, 1.2, 1.75),
      atraso: entre(aleatorio, 0, 0.16),
      oscilacao: entre(aleatorio, 0, Math.PI * 2),
    });
  }

  return particulas;
}

export interface OpcoesNumeroAnimado {
  readonly duracao?: number;
  readonly reduzirMovimento?: boolean;
  readonly formatar?: (valor: number) => string;
}

/**
 * Conta do zero até o valor final com desaceleração. Com movimento reduzido
 * (ou valor zero), escreve o valor final direto, sem quadros intermediários.
 */
export function animarNumero(
  elemento: HTMLElement,
  valorFinal: number,
  opcoes: OpcoesNumeroAnimado = {},
): void {
  const formatar = opcoes.formatar ?? formatarReais;
  const reduzir = opcoes.reduzirMovimento ?? prefereMovimentoReduzido();
  if (reduzir || valorFinal === 0 || typeof requestAnimationFrame !== 'function') {
    elemento.textContent = formatar(valorFinal);
    return;
  }

  const duracao = Math.max(1, opcoes.duracao ?? 900);
  elemento.textContent = formatar(0);
  const inicio = performance.now();
  const passo = (agora: number): void => {
    if (!elemento.isConnected) {
      return;
    }
    const avanco = (agora - inicio) / duracao;
    elemento.textContent = formatar(interpolarNumero(0, valorFinal, avanco));
    if (avanco < 1) {
      requestAnimationFrame(passo);
      return;
    }
    elemento.textContent = formatar(valorFinal);
  };
  requestAnimationFrame(passo);
}

interface SimulacaoParticula {
  readonly particula: ParticulaFesta;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotacao: number;
}

function desenharConfete(
  contexto: CanvasRenderingContext2D,
  simulacao: SimulacaoParticula,
  tempo: number,
  opacidade: number,
): void {
  const { particula } = simulacao;
  const larguraOscilante = Math.max(0.2, Math.abs(Math.cos(tempo * 8 + particula.oscilacao)));
  const tremor = Math.sin(tempo * 6 + particula.oscilacao) * 4;
  contexto.save();
  contexto.globalAlpha = opacidade;
  contexto.translate(simulacao.x + tremor, simulacao.y);
  contexto.rotate(simulacao.rotacao);
  contexto.scale(larguraOscilante, 1);
  contexto.fillStyle = particula.cor;
  contexto.fillRect(-particula.largura / 2, -particula.altura / 2, particula.largura, particula.altura);
  contexto.restore();
}

function desenharMoeda(
  contexto: CanvasRenderingContext2D,
  simulacao: SimulacaoParticula,
  opacidade: number,
): void {
  const { particula } = simulacao;
  const raio = particula.largura / 2;
  const giroVertical = Math.cos(simulacao.rotacao);
  const escalaX = Math.abs(giroVertical) < 0.22 ? (giroVertical < 0 ? -0.22 : 0.22) : giroVertical;
  contexto.save();
  contexto.globalAlpha = opacidade;
  contexto.translate(simulacao.x, simulacao.y);
  contexto.scale(escalaX, 1);

  contexto.beginPath();
  contexto.arc(0, 0, raio, 0, Math.PI * 2);
  contexto.fillStyle = particula.cor;
  contexto.fill();
  contexto.lineWidth = Math.max(1.2, raio * 0.2);
  contexto.strokeStyle = COR_BORDA_MOEDA;
  contexto.stroke();

  contexto.beginPath();
  contexto.arc(0, 0, raio * 0.62, 0, Math.PI * 2);
  contexto.lineWidth = Math.max(1, raio * 0.13);
  contexto.strokeStyle = COR_BRILHO_MOEDA;
  contexto.stroke();
  contexto.restore();
}

/**
 * Dispara a celebração curta em um canvas fixo sobre a tela, sem bloquear
 * cliques ou foco. Devolve uma função para cancelar e remover o canvas.
 * Com `prefers-reduced-motion`, não cria canvas nem anima nada.
 */
export function dispararFestaVisual(
  origem: HTMLElement | null,
  intensidade: IntensidadeFesta,
): () => void {
  if (
    typeof document === 'undefined' ||
    typeof window === 'undefined' ||
    typeof requestAnimationFrame !== 'function' ||
    prefereMovimentoReduzido()
  ) {
    return () => undefined;
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'festa-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const contexto = canvas.getContext('2d');
  if (contexto === null) {
    return () => undefined;
  }

  const densidade = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  let largura = window.innerWidth;
  let altura = window.innerHeight;

  const redimensionar = (): void => {
    largura = window.innerWidth;
    altura = window.innerHeight;
    canvas.width = Math.max(1, Math.round(largura * densidade));
    canvas.height = Math.max(1, Math.round(altura * densidade));
  };
  redimensionar();

  let encerrada = false;
  let quadro = 0;
  const cancelar = (): void => {
    if (encerrada) {
      return;
    }
    encerrada = true;
    cancelAnimationFrame(quadro);
    window.removeEventListener('resize', redimensionar);
    canvas.remove();
  };

  document.body.append(canvas);
  window.addEventListener('resize', redimensionar, { passive: true });

  const retangulo = origem !== null && origem.isConnected ? origem.getBoundingClientRect() : null;
  const origemX =
    retangulo !== null && retangulo.width > 0 ? retangulo.left + retangulo.width / 2 : largura / 2;
  const origemY =
    retangulo !== null && retangulo.height > 0
      ? Math.max(24, retangulo.top + Math.min(64, retangulo.height * 0.25))
      : altura * 0.28;

  const simulacoes: SimulacaoParticula[] = criarParticulasFesta({
    largura,
    altura,
    origemX,
    origemY,
    intensidade,
  }).map((particula) => ({
    particula,
    x: particula.x,
    y: particula.y,
    vx: particula.vx,
    vy: particula.vy,
    rotacao: particula.rotacao,
  }));

  let inicio: number | null = null;
  let anterior = 0;

  const desenhar = (agora: number): void => {
    if (encerrada) {
      return;
    }
    if (inicio === null) {
      inicio = agora;
      anterior = agora;
    }
    const delta = Math.min(0.05, Math.max(0, (agora - anterior) / 1000));
    anterior = agora;
    const tempoTotal = (agora - inicio) / 1000;

    contexto.setTransform(densidade, 0, 0, densidade, 0, 0);
    contexto.clearRect(0, 0, largura, altura);

    let algumaAtiva = false;
    for (const simulacao of simulacoes) {
      const { particula } = simulacao;
      const tempo = tempoTotal - particula.atraso;
      if (tempo < 0) {
        algumaAtiva = true;
        continue;
      }
      if (tempo > particula.vida) {
        continue;
      }
      algumaAtiva = true;

      const arrasto = Math.exp((particula.tipo === 'moeda' ? -1.15 : -1.7) * delta);
      const gravidade = particula.tipo === 'moeda' ? 1280 : 1080;
      simulacao.vx *= arrasto;
      simulacao.vy = simulacao.vy * arrasto + gravidade * delta;
      simulacao.x += simulacao.vx * delta;
      simulacao.y += simulacao.vy * delta;
      simulacao.rotacao += particula.giro * delta;

      const restante = particula.vida - tempo;
      const opacidade = Math.max(0, Math.min(1, restante / 0.32));
      if (particula.tipo === 'moeda') {
        desenharMoeda(contexto, simulacao, opacidade);
      } else {
        desenharConfete(contexto, simulacao, tempo, opacidade);
      }
    }

    if (algumaAtiva) {
      quadro = requestAnimationFrame(desenhar);
      return;
    }
    cancelar();
  };

  quadro = requestAnimationFrame(desenhar);
  return cancelar;
}
