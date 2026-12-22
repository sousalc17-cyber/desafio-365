import type { DadosCompartilhamento } from './compartilhar';
import { NOME_ARQUIVO_COMPARTILHAMENTO, quebrarTexto } from './compartilhar';

/** Dimensões fixas da imagem vertical (proporção 9:16 de stories). */
export const LARGURA_IMAGEM_COMPARTILHAMENTO = 1080;
export const ALTURA_IMAGEM_COMPARTILHAMENTO = 1920;

/** Paleta da imagem, alinhada aos tokens do projeto (60% calmo, 30% estrutura, 10% impacto). */
export const PALETA_COMPARTILHAMENTO = Object.freeze({
  fundo: '#f6f1e7',
  superficie: '#fffdf8',
  superficieSuave: '#f0eadf',
  borda: '#ded6c8',
  bordaForte: '#877f72',
  texto: '#232d28',
  textoSuave: '#5d665f',
  acento: '#ee6c2f',
  acentoEscuro: '#a83a17',
  celebracao: '#f0b429',
  contornoCelebracao: 'rgba(35, 45, 40, 0.22)',
});

const FAMILIA_FONTE = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function fonte(peso: number, tamanho: number): string {
  return `${peso} ${tamanho}px ${FAMILIA_FONTE}`;
}

function medirTexto(
  ctx: CanvasRenderingContext2D,
  texto: string,
  peso: number,
  tamanho: number,
): number {
  ctx.font = fonte(peso, tamanho);
  return ctx.measureText(texto).width;
}

function linhasPara(
  ctx: CanvasRenderingContext2D,
  texto: string,
  peso: number,
  tamanho: number,
  larguraMaxima: number,
): readonly string[] {
  ctx.font = fonte(peso, tamanho);
  return quebrarTexto(texto, larguraMaxima, (linha) => ctx.measureText(linha).width);
}

function caminhoRetanguloArredondado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  raio: number,
): void {
  const r = Math.max(0, Math.min(raio, largura / 2, altura / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + largura - r, y);
  ctx.quadraticCurveTo(x + largura, y, x + largura, y + r);
  ctx.lineTo(x + largura, y + altura - r);
  ctx.quadraticCurveTo(x + largura, y + altura, x + largura - r, y + altura);
  ctx.lineTo(x + r, y + altura);
  ctx.quadraticCurveTo(x, y + altura, x, y + altura - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function preencherRetanguloArredondado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  raio: number,
  cor: string,
): void {
  caminhoRetanguloArredondado(ctx, x, y, largura, altura, raio);
  ctx.fillStyle = cor;
  ctx.fill();
}

function desenharCartao(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  raio: number,
): void {
  caminhoRetanguloArredondado(ctx, x, y, largura, altura, raio);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.superficie;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETA_COMPARTILHAMENTO.borda;
  ctx.stroke();
}

function faixaSuperiorDoCartao(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  raio: number,
  cor: string,
  espessura: number,
): void {
  ctx.save();
  caminhoRetanguloArredondado(ctx, x, y, largura, altura, raio);
  ctx.clip();
  ctx.fillStyle = cor;
  ctx.fillRect(x, y, largura, espessura);
  ctx.restore();
}

function escreverLinhas(
  ctx: CanvasRenderingContext2D,
  linhas: readonly string[],
  x: number,
  y: number,
  peso: number,
  tamanho: number,
  alturaLinha: number,
  cor: string,
  alinhamento: CanvasTextAlign = 'left',
): number {
  ctx.font = fonte(peso, tamanho);
  ctx.fillStyle = cor;
  ctx.textAlign = alinhamento;
  ctx.textBaseline = 'top';
  linhas.forEach((linha, indice) => {
    ctx.fillText(linha, x, y + indice * alturaLinha);
  });
  ctx.textAlign = 'left';
  return linhas.length * alturaLinha;
}

function linhasAjustadas(
  ctx: CanvasRenderingContext2D,
  texto: string,
  peso: number,
  tamanhoInicial: number,
  tamanhoMinimo: number,
  larguraMaxima: number,
  maximoLinhas: number,
): { readonly tamanho: number; readonly linhas: readonly string[] } {
  let tamanho = tamanhoInicial;
  let linhas = linhasPara(ctx, texto, peso, tamanho, larguraMaxima);
  while (linhas.length > maximoLinhas && tamanho > tamanhoMinimo) {
    tamanho = Math.max(tamanhoMinimo, tamanho - 2);
    linhas = linhasPara(ctx, texto, peso, tamanho, larguraMaxima);
  }
  return { tamanho, linhas };
}

function desenharMarcaGrade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
): void {
  const celula = 12;
  const espaco = 4;
  const preenchidas = new Set([0, 2, 4, 6, 8]);
  for (let indice = 0; indice < 9; indice += 1) {
    const coluna = indice % 3;
    const linha = Math.floor(indice / 3);
    const cx = x + coluna * (celula + espaco);
    const cy = y + linha * (celula + espaco);
    if (preenchidas.has(indice)) {
      preencherRetanguloArredondado(
        ctx,
        cx,
        cy,
        celula,
        celula,
        3,
        PALETA_COMPARTILHAMENTO.acento,
      );
    } else {
      caminhoRetanguloArredondado(ctx, cx, cy, celula, celula, 3);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = PALETA_COMPARTILHAMENTO.bordaForte;
      ctx.stroke();
    }
  }
}

function desenharEstrela(
  ctx: CanvasRenderingContext2D,
  centroX: number,
  centroY: number,
  raioExterno: number,
  raioInterno: number,
  cor: string,
): void {
  ctx.beginPath();
  for (let ponto = 0; ponto < 10; ponto += 1) {
    const raio = ponto % 2 === 0 ? raioExterno : raioInterno;
    const angulo = -Math.PI / 2 + (ponto * Math.PI) / 5;
    const x = centroX + Math.cos(angulo) * raio;
    const y = centroY + Math.sin(angulo) * raio;
    if (ponto === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
  ctx.fillStyle = cor;
  ctx.fill();
}

/**
 * Desenha a imagem vertical 1080×1920 no contexto informado.
 * Todos os textos vêm de DadosCompartilhamento e são ajustados por medição real.
 */
export function desenharImagemCompartilhamento(
  ctx: CanvasRenderingContext2D,
  dados: DadosCompartilhamento,
): void {
  const largura = LARGURA_IMAGEM_COMPARTILHAMENTO;
  const altura = ALTURA_IMAGEM_COMPARTILHAMENTO;
  const margem = 64;
  const larguraConteudo = largura - margem * 2;
  const direita = largura - margem;

  ctx.save();
  ctx.clearRect(0, 0, largura, altura);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.fundo;
  ctx.fillRect(0, 0, largura, altura);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Topo: marca discreta à esquerda e selo do modo à direita.
  desenharMarcaGrade(ctx, margem, 58);
  ctx.font = fonte(800, 40);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.texto;
  ctx.textBaseline = 'top';
  ctx.fillText('Desafio 365', margem + 44 + 16, 60);

  const larguraSelo = medirTexto(ctx, dados.nomeModo, 700, 32) + 44;
  const seloX = direita - larguraSelo;
  preencherRetanguloArredondado(ctx, seloX, 58, larguraSelo, 44, 22, PALETA_COMPARTILHAMENTO.superficieSuave);
  caminhoRetanguloArredondado(ctx, seloX, 58, larguraSelo, 44, 22);
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETA_COMPARTILHAMENTO.borda;
  ctx.stroke();
  ctx.font = fonte(700, 32);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.texto;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(dados.nomeModo, seloX + larguraSelo / 2, 58 + 22);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  let cursor = 104 + 26;

  // Título: apelido opcional ou "Meu progresso".
  if (dados.sobretitulo !== null) {
    ctx.font = fonte(600, 38);
    ctx.fillStyle = PALETA_COMPARTILHAMENTO.textoSuave;
    ctx.fillText(dados.sobretitulo, margem, cursor);
    cursor += 44;
  }
  let tamanhoTitulo = 84;
  while (
    tamanhoTitulo > 54 &&
    medirTexto(ctx, dados.titulo, 800, tamanhoTitulo) > larguraConteudo
  ) {
    tamanhoTitulo -= 2;
  }
  let linhasTitulo =
    medirTexto(ctx, dados.titulo, 800, tamanhoTitulo) <= larguraConteudo
      ? [dados.titulo]
      : linhasPara(ctx, dados.titulo, 800, tamanhoTitulo, larguraConteudo);
  if (linhasTitulo.length > 2) {
    linhasTitulo = linhasTitulo.slice(0, 2);
  }
  const alturaLinhaTitulo = Math.round(tamanhoTitulo * 1.12);
  ctx.font = fonte(800, tamanhoTitulo);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.texto;
  ctx.textBaseline = 'top';
  linhasTitulo.forEach((linha, indice) => {
    ctx.fillText(linha, margem, cursor + indice * alturaLinhaTitulo);
  });
  cursor += linhasTitulo.length * alturaLinhaTitulo + 22;

  // Cartão principal: porcentagem, barra e valor guardado (ou só a contagem).
  const heroX = margem;
  const heroW = larguraConteudo;
  const heroRaio = 40;
  const heroPad = 44;
  const heroTopo = 34;
  const heroBase = 30;
  const percentualLinha = 154;
  const valorGuardado = dados.valorGuardado;
  let heroAltura = heroTopo + 42 + 4 + percentualLinha + 10 + 22 + 16 + 50 + heroBase;
  if (valorGuardado !== null) {
    heroAltura += 6 + 52;
  }
  desenharCartao(ctx, heroX, cursor, heroW, heroAltura, heroRaio);
  faixaSuperiorDoCartao(
    ctx,
    heroX,
    cursor,
    heroW,
    heroAltura,
    heroRaio,
    PALETA_COMPARTILHAMENTO.acento,
    10,
  );

  let internoX = heroX + heroPad;
  const internoW = heroW - heroPad * 2;
  let y = cursor + heroTopo;
  ctx.font = fonte(700, 36);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.textoSuave;
  ctx.textBaseline = 'top';
  ctx.fillText('Progresso da grade', internoX, y);
  y += 42 + 4;

  ctx.font = fonte(800, 144);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.acentoEscuro;
  ctx.fillText(dados.percentualTexto, internoX - 4, y);
  y += percentualLinha + 10;

  const barraY = y;
  preencherRetanguloArredondado(
    ctx,
    internoX,
    barraY,
    internoW,
    22,
    11,
    PALETA_COMPARTILHAMENTO.superficieSuave,
  );
  const limitado = Math.max(0, Math.min(100, dados.percentual));
  if (limitado > 0) {
    const larguraPreenchida = Math.max(22, Math.round((internoW * limitado) / 100));
    preencherRetanguloArredondado(
      ctx,
      internoX,
      barraY,
      Math.min(internoW, larguraPreenchida),
      22,
      11,
      PALETA_COMPARTILHAMENTO.acento,
    );
  }
  y = barraY + 22 + 16;

  ctx.font = fonte(700, 42);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.texto;
  ctx.textBaseline = 'top';
  ctx.fillText(dados.contagemTexto, internoX, y);
  y += 50;
  if (valorGuardado !== null) {
    y += 6;
    ctx.font = fonte(800, 44);
    ctx.fillStyle = PALETA_COMPARTILHAMENTO.acentoEscuro;
    ctx.fillText(valorGuardado, internoX, y);
    y += 52;
  }
  cursor += heroAltura + 20;

  // Cartão da grade: cada célula é um valor do modo, riscado ou livre.
  const gradeX = margem;
  const gradeW = larguraConteudo;
  const gradeRaio = 36;
  const gradePad = 28;
  const gradeInnerX = gradeX + 32;
  const gradeInnerW = gradeW - 64;
  const colunas = dados.grade.colunas;
  const espacoCelula = dados.modo === '30' ? 12 : 5;
  const celula = (gradeInnerW - espacoCelula * (colunas - 1)) / colunas;
  const linhasGrade = Math.ceil(dados.grade.celulas.length / colunas);
  const gradeAltura =
    celula * linhasGrade + espacoCelula * Math.max(0, linhasGrade - 1);
  const cartaoGradeAltura = gradePad + 44 + 14 + gradeAltura + gradePad;
  desenharCartao(ctx, gradeX, cursor, gradeW, cartaoGradeAltura, gradeRaio);

  const cabecalhoGradeY = cursor + gradePad;
  ctx.font = fonte(700, 40);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.texto;
  ctx.textBaseline = 'top';
  ctx.fillText('Sua grade', gradeInnerX, cabecalhoGradeY + 1);

  // Legenda à direita do título da grade.
  ctx.textBaseline = 'middle';
  const legendaY = cabecalhoGradeY + 22;
  const tamanhoLegenda = 30;
  const rotuloRiscado = 'riscado';
  const rotuloLivre = 'livre';
  const larguraRiscado = medirTexto(ctx, rotuloRiscado, 500, tamanhoLegenda);
  const larguraLivre = medirTexto(ctx, rotuloLivre, 500, tamanhoLegenda);
  const swatch = 22;
  const swatchGap = 8;
  const itemGap = 22;
  const totalLegenda =
    swatch + swatchGap + larguraLivre + itemGap + swatch + swatchGap + larguraRiscado;
  let legendaX = gradeInnerX + gradeInnerW - totalLegenda;
  preencherRetanguloArredondado(
    ctx,
    legendaX,
    legendaY - swatch / 2,
    swatch,
    swatch,
    5,
    PALETA_COMPARTILHAMENTO.superficieSuave,
  );
  caminhoRetanguloArredondado(ctx, legendaX, legendaY - swatch / 2, swatch, swatch, 5);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = PALETA_COMPARTILHAMENTO.bordaForte;
  ctx.stroke();
  ctx.font = fonte(500, tamanhoLegenda);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.textoSuave;
  ctx.fillText(rotuloLivre, legendaX + swatch + swatchGap, legendaY + 1);
  legendaX += swatch + swatchGap + larguraLivre + itemGap;
  preencherRetanguloArredondado(
    ctx,
    legendaX,
    legendaY - swatch / 2,
    swatch,
    swatch,
    5,
    PALETA_COMPARTILHAMENTO.texto,
  );
  ctx.fillText(rotuloRiscado, legendaX + swatch + swatchGap, legendaY + 1);
  ctx.textBaseline = 'top';

  const gradeY = cabecalhoGradeY + 44 + 14;
  dados.grade.celulas.forEach((celulaDados, indice) => {
    const coluna = indice % colunas;
    const linha = Math.floor(indice / colunas);
    const cx = gradeInnerX + coluna * (celula + espacoCelula);
    const cy = gradeY + linha * (celula + espacoCelula);
    const raioCelula = celula >= 60 ? 14 : 6;
    if (celulaDados.riscado) {
      preencherRetanguloArredondado(
        ctx,
        cx,
        cy,
        celula,
        celula,
        raioCelula,
        PALETA_COMPARTILHAMENTO.texto,
      );
    } else {
      preencherRetanguloArredondado(
        ctx,
        cx,
        cy,
        celula,
        celula,
        raioCelula,
        PALETA_COMPARTILHAMENTO.superficieSuave,
      );
      caminhoRetanguloArredondado(ctx, cx, cy, celula, celula, raioCelula);
      ctx.lineWidth = celula >= 60 ? 2 : 1.4;
      ctx.strokeStyle = PALETA_COMPARTILHAMENTO.bordaForte;
      ctx.stroke();
    }
    if (dados.grade.mostrarNumeros) {
      const texto = String(celulaDados.valor);
      const tamanhoNumero = 36;
      ctx.font = fonte(800, tamanhoNumero);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = celulaDados.riscado
        ? PALETA_COMPARTILHAMENTO.superficie
        : PALETA_COMPARTILHAMENTO.texto;
      const centroX = cx + celula / 2;
      const centroY = cy + celula / 2;
      ctx.fillText(texto, centroX, centroY + 1);
      if (celulaDados.riscado) {
        const larguraNumero = ctx.measureText(texto).width;
        ctx.strokeStyle = PALETA_COMPARTILHAMENTO.acento;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centroX - larguraNumero / 2 - 4, centroY + 1);
        ctx.lineTo(centroX + larguraNumero / 2 + 4, centroY + 1);
        ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
    }
  });
  cursor += cartaoGradeAltura + 20;

  // Dois cartões de métricas: sequência e nível.
  const tileGap = 20;
  const tileW = (larguraConteudo - tileGap) / 2;
  const tilePad = 28;
  const linhasSequencia = linhasAjustadas(
    ctx,
    dados.sequencia.detalhe,
    500,
    36,
    30,
    tileW - tilePad * 2,
    2,
  );
  const linhasNivel = linhasAjustadas(
    ctx,
    dados.nivel.detalhe,
    500,
    36,
    30,
    tileW - tilePad * 2,
    2,
  );
  const maxLinhasDetalhe = Math.max(
    linhasSequencia.linhas.length,
    linhasNivel.linhas.length,
  );
  const alturaLinhaDetalhe = 46;
  const tileAltura =
    tilePad + 42 + 2 + 68 + 4 + maxLinhasDetalhe * alturaLinhaDetalhe + 26;

  const desenharTile = (
    x: number,
    titulo: string,
    valor: string,
    unidade: string,
    linhas: readonly string[],
    tamanhoDetalhe: number,
  ): void => {
    desenharCartao(ctx, x, cursor, tileW, tileAltura, 32);
    let ty = cursor + tilePad;
    ctx.font = fonte(700, 36);
    ctx.fillStyle = PALETA_COMPARTILHAMENTO.textoSuave;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(titulo, x + tilePad, ty);
    ty += 42 + 2;

    ctx.font = fonte(800, 64);
    ctx.fillStyle = PALETA_COMPARTILHAMENTO.texto;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(valor, x + tilePad, ty + 56);
    const larguraValor = ctx.measureText(valor).width;
    ctx.font = fonte(600, 32);
    ctx.fillStyle = PALETA_COMPARTILHAMENTO.textoSuave;
    ctx.fillText(unidade, x + tilePad + larguraValor + 10, ty + 56);
    ctx.textBaseline = 'top';
    ty += 68 + 4;

    escreverLinhas(
      ctx,
      linhas,
      x + tilePad,
      ty,
      500,
      tamanhoDetalhe,
      alturaLinhaDetalhe,
      PALETA_COMPARTILHAMENTO.textoSuave,
    );
  };

  desenharTile(
    margem,
    dados.sequencia.rotulo,
    dados.sequencia.valor,
    dados.sequencia.unidade,
    linhasSequencia.linhas,
    linhasSequencia.tamanho,
  );
  desenharTile(
    margem + tileW + tileGap,
    dados.nivel.rotulo,
    dados.nivel.valor,
    dados.nivel.unidade,
    linhasNivel.linhas,
    linhasNivel.tamanho,
  );
  cursor += tileAltura + 18;

  // Medalha mais recente ou próxima medalha, com selo dourado pontual.
  const medalha = dados.medalha;
  const medalhaX = margem;
  const medalhaW = larguraConteudo;
  const medalhaRaio = 32;
  const medalhaPadTopo = 28;
  const medalhaPadBase = 28;
  const medalhaIcone = 92;
  const medalhaIconeX = medalhaX + 12 + 26;
  const medalhaTextoX = medalhaIconeX + medalhaIcone + 26;
  const medalhaTextoW = direita - 32 - medalhaTextoX;
  const linhasNomeMedalha = linhasPara(ctx, medalha.nome, 800, 48, medalhaTextoW);
  const detalheMedalha =
    medalha.detalhe !== null
      ? linhasAjustadas(ctx, medalha.detalhe, 500, 36, 30, medalhaTextoW, 2)
      : null;
  const linhasDetalheMedalha = detalheMedalha?.linhas ?? [];
  const alturaTextoMedalha =
    42 +
    4 +
    linhasNomeMedalha.length * 56 +
    (detalheMedalha !== null ? 4 + linhasDetalheMedalha.length * 46 : 0);
  const conteudoMedalhaAltura = Math.max(medalhaIcone, alturaTextoMedalha);
  const medalhaAltura = medalhaPadTopo + conteudoMedalhaAltura + medalhaPadBase;

  desenharCartao(ctx, medalhaX, cursor, medalhaW, medalhaAltura, medalhaRaio);
  ctx.save();
  caminhoRetanguloArredondado(ctx, medalhaX, cursor, medalhaW, medalhaAltura, medalhaRaio);
  ctx.clip();
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.celebracao;
  ctx.fillRect(medalhaX, cursor, 12, medalhaAltura);
  ctx.restore();

  const iconeCentroX = medalhaIconeX + medalhaIcone / 2;
  const iconeCentroY = cursor + medalhaPadTopo + conteudoMedalhaAltura / 2;
  ctx.beginPath();
  ctx.arc(iconeCentroX, iconeCentroY, 46, 0, Math.PI * 2);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.celebracao;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(iconeCentroX, iconeCentroY, 36, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETA_COMPARTILHAMENTO.contornoCelebracao;
  ctx.stroke();
  desenharEstrela(
    ctx,
    iconeCentroX,
    iconeCentroY,
    25,
    11,
    PALETA_COMPARTILHAMENTO.texto,
  );

  let medalhaY =
    cursor + medalhaPadTopo + (conteudoMedalhaAltura - alturaTextoMedalha) / 2;
  ctx.font = fonte(700, 36);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.textoSuave;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(medalha.rotulo, medalhaTextoX, medalhaY);
  medalhaY += 42 + 4;
  escreverLinhas(
    ctx,
    linhasNomeMedalha,
    medalhaTextoX,
    medalhaY,
    800,
    48,
    56,
    PALETA_COMPARTILHAMENTO.texto,
  );
  medalhaY += linhasNomeMedalha.length * 56;
  if (detalheMedalha !== null) {
    medalhaY += 4;
    escreverLinhas(
      ctx,
      linhasDetalheMedalha,
      medalhaTextoX,
      medalhaY,
      500,
      detalheMedalha.tamanho,
      46,
      PALETA_COMPARTILHAMENTO.textoSuave,
    );
  }

  // Rodapé discreto, fixo na base da imagem.
  const rodapeY = altura - 56 - 40;
  const partesRodape = dados.rodape.split(' · ');
  const marcaRodape = partesRodape[0] ?? '';
  const restoRodape =
    partesRodape.length > 1 ? ` · ${partesRodape.slice(1).join(' · ')}` : '';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = fonte(800, 34);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.acentoEscuro;
  ctx.fillText(marcaRodape, margem, rodapeY);
  const larguraMarcaRodape = ctx.measureText(marcaRodape).width;
  ctx.font = fonte(500, 34);
  ctx.fillStyle = PALETA_COMPARTILHAMENTO.textoSuave;
  ctx.fillText(restoRodape, margem + larguraMarcaRodape, rodapeY);

  ctx.restore();
}

/** Cria um canvas com a imagem já desenhada, com atributos de 1080×1920. */
export function criarCanvasCompartilhamento(
  dados: DadosCompartilhamento,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = LARGURA_IMAGEM_COMPARTILHAMENTO;
  canvas.height = ALTURA_IMAGEM_COMPARTILHAMENTO;
  desenharNoCanvasCompartilhamento(canvas, dados);
  return canvas;
}

/** Redesenha um canvas existente com novos dados; devolve false se o canvas não existir. */
export function desenharNoCanvasCompartilhamento(
  canvas: HTMLCanvasElement,
  dados: DadosCompartilhamento,
): boolean {
  const ctx = canvas.getContext('2d');
  if (ctx === null) {
    return false;
  }
  desenharImagemCompartilhamento(ctx, dados);
  return true;
}

/**
 * Exporta o canvas atual como PNG de forma síncrona, sem enviar dados para lugar nenhum.
 * A conversão síncrona preserva a ativação do toque no compartilhamento nativo.
 */
export function criarArquivoDoCanvasCompartilhamento(canvas: HTMLCanvasElement): File {
  const dataUrl = canvas.toDataURL('image/png');
  const separador = dataUrl.indexOf(',');
  if (separador < 0) {
    throw new Error('Não foi possível gerar a imagem.');
  }
  const binario = atob(dataUrl.slice(separador + 1));
  const bytes = new Uint8Array(binario.length);
  for (let indice = 0; indice < binario.length; indice += 1) {
    bytes[indice] = binario.charCodeAt(indice);
  }
  return new File([bytes], NOME_ARQUIVO_COMPARTILHAMENTO, { type: 'image/png' });
}
