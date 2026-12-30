const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
const context = vm.createContext({ window: { addEventListener() {} } });
vm.runInContext(script, context);
const run = (code) => vm.runInContext(code, context);

test('app empacotado não depende de CDN', () => {
  assert.doesNotMatch(html, /<(script|link)[^>]+https:\/\//);
});

test('preço segue o número de combinações', () => {
  assert.strictEqual(run("gamePrice('megasena', 6)"), 6);
  assert.strictEqual(run("gamePrice('megasena', 20)"), 232560);
  assert.strictEqual(run("gamePrice('lotofacil', 16)"), 56);
});

test('faixas premiadas em jogo desdobrado', () => {
  assert.strictEqual(run("countWinningBets('megasena', 7, 6)"), '1× 6 acertos, 6× 5 acertos');
  assert.strictEqual(run("countWinningBets('megasena', 6, 3)"), '');
});

test('sorteio inválido é rejeitado', () => {
  const check = (n) => run(`sanitizeDraw({ numero: 1, listaDezenas: ${JSON.stringify(n)} }, 'megasena', '')`);
  assert.ok(check(['01', '02', '03', '04', '05', '60']));
  assert.strictEqual(check([1, 2, 3, 4, 5, 61]), null);
  assert.strictEqual(check([1, 1, 3, 4, 5, 6]), null);
  assert.strictEqual(check([1, 2, 3]), null);
});
