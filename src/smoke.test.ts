import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Teste trivial do esqueleto (issue #2). Será substituído pelos testes de domínio nas próximas issues.
describe('esqueleto do projeto', () => {
  it('index.html tem ponto de montagem, viewport mobile e entrada do app', () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain('id="app"');
    expect(html).toContain('name="viewport"');
    expect(html).toContain('/src/main.ts');
  });
});
