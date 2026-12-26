/**
 * Ícones do Lucide (https://lucide.dev) usados nas telas do Desafio 365.
 *
 * Os desenhos abaixo foram copiados do repositório oficial lucide-icons/lucide,
 * licenciado sob ISC. Ficam como dados SVG inline (sem dependência de runtime)
 * e são montados pelo `criarIcone` em `app.ts` com traço 1,8, pontas arredondadas
 * e `currentColor`, seguindo o padrão do Lucide.
 *
 * Licença ISC (Lucide):
 * Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of
 * Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.
 * Permission to use, copy, modify, and/or distribute this software for any purpose
 * with or without fee is hereby granted, provided that the above copyright notice
 * and this permission notice appear in all copies.
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
 * REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
 * FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT,
 * OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE,
 * DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS
 * ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 */

export type NomeIcone =
  | 'inicio'
  | 'grade'
  | 'medalhas'
  | 'compartilhar'
  | 'backup'
  | 'seta'
  | 'menu'
  | 'fechar'
  | 'moeda'
  | 'chama'
  | 'trofeu'
  | 'alvo'
  | 'calendario'
  | 'check'
  | 'check-duplo'
  | 'cadeado'
  | 'mao-moeda'
  | 'tendencia';

export type TagIcone = 'path' | 'circle' | 'rect';

export interface ElementoIcone {
  readonly tag: TagIcone;
  readonly atributos: Readonly<Record<string, string>>;
}

function caminho(d: string): ElementoIcone {
  return Object.freeze({ tag: 'path', atributos: Object.freeze({ d }) });
}

function circulo(cx: string, cy: string, r: string): ElementoIcone {
  return Object.freeze({ tag: 'circle', atributos: Object.freeze({ cx, cy, r }) });
}

function retangulo(atributos: Readonly<Record<string, string>>): ElementoIcone {
  return Object.freeze({ tag: 'rect', atributos: Object.freeze({ ...atributos }) });
}

export const ICONES_LUCIDE: Readonly<Record<NomeIcone, readonly ElementoIcone[]>> = Object.freeze({
  // Lucide `house`
  inicio: Object.freeze([
    caminho('M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8'),
    caminho('M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'),
  ]),
  // Lucide `layout-grid`
  grade: Object.freeze([
    retangulo({ width: '7', height: '7', x: '3', y: '3', rx: '1' }),
    retangulo({ width: '7', height: '7', x: '14', y: '3', rx: '1' }),
    retangulo({ width: '7', height: '7', x: '14', y: '14', rx: '1' }),
    retangulo({ width: '7', height: '7', x: '3', y: '14', rx: '1' }),
  ]),
  // Lucide `medal`
  medalhas: Object.freeze([
    caminho('M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15'),
    caminho('M11 12 5.12 2.2'),
    caminho('m13 12 5.88-9.8'),
    caminho('M8 7h8'),
    circulo('12', '17', '5'),
    caminho('M12 18v-2h-.5'),
  ]),
  // Lucide `upload`
  compartilhar: Object.freeze([
    caminho('M12 3v12'),
    caminho('m17 8-5-5-5 5'),
    caminho('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4'),
  ]),
  // Lucide `archive`
  backup: Object.freeze([
    retangulo({ width: '20', height: '5', x: '2', y: '3', rx: '1' }),
    caminho('M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8'),
    caminho('M10 12h4'),
  ]),
  // Lucide `chevron-right`
  seta: Object.freeze([caminho('m9 18 6-6-6-6')]),
  // Lucide `menu`
  menu: Object.freeze([
    caminho('M4 5h16'),
    caminho('M4 12h16'),
    caminho('M4 19h16'),
  ]),
  // Lucide `x`
  fechar: Object.freeze([
    caminho('M18 6 6 18'),
    caminho('m6 6 12 12'),
  ]),
  // Lucide `coins`
  moeda: Object.freeze([
    caminho('M13.744 17.736a6 6 0 1 1-7.48-7.48'),
    caminho('M15 6h1v4'),
    caminho('m6.134 14.768.866-.5 2 3.464'),
    circulo('16', '8', '6'),
  ]),
  // Lucide `flame`
  chama: Object.freeze([
    caminho('M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4'),
  ]),
  // Lucide `trophy`
  trofeu: Object.freeze([
    caminho('M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2'),
    caminho('M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2'),
    caminho('M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3'),
    caminho('M4 22h16'),
    caminho('M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z'),
    caminho('M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3'),
  ]),
  // Lucide `target`
  alvo: Object.freeze([
    circulo('12', '12', '10'),
    circulo('12', '12', '6'),
    circulo('12', '12', '2'),
  ]),
  // Lucide `calendar-check`
  calendario: Object.freeze([
    caminho('M8 2v3'),
    caminho('M16 2v3'),
    retangulo({ width: '18', height: '18', x: '3', y: '3', rx: '2' }),
    caminho('M3 9h18'),
    caminho('m9 15 2 2 4-4'),
  ]),
  // Lucide `check`
  check: Object.freeze([caminho('M20 6 9 17l-5-5')]),
  // Lucide `check-check`
  'check-duplo': Object.freeze([
    caminho('M18 6 7 17l-5-5'),
    caminho('m22 10-7.5 7.5L13 16'),
  ]),
  // Lucide `lock`
  cadeado: Object.freeze([
    retangulo({ width: '18', height: '11', x: '3', y: '11', rx: '2', ry: '2' }),
    caminho('M7 11V7a5 5 0 0 1 10 0v4'),
  ]),
  // Lucide `hand-coins`
  'mao-moeda': Object.freeze([
    caminho('M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17'),
    caminho('m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9'),
    caminho('m2 16 6 6'),
    circulo('16', '9', '2.9'),
    circulo('6', '5', '3'),
  ]),
  // Lucide `trending-up`
  tendencia: Object.freeze([
    caminho('M16 7h6v6'),
    caminho('m22 7-8.5 8.5-5-5L2 17'),
  ]),
});
