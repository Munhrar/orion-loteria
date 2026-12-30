// Gera app/ a partir do index.html da raiz, trocando as CDNs por arquivos locais (funciona offline).
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const out = path.join(root, 'app');
const vendor = path.join(out, 'vendor');
const mod = (p) => path.join(root, 'node_modules', p);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(vendor, 'files'), { recursive: true });

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function replaceOnce(pattern, value) {
  if (!pattern.test(html)) throw new Error(`Trecho não encontrado no index.html: ${pattern}`);
  html = html.replace(pattern, () => value);
}

const config = html.match(/<script>\s*(tailwind\.config = [\s\S]*?)<\/script>/);
if (!config) throw new Error('tailwind.config não encontrado');
const theme = config[1].replace('tailwind.config =', 'const cfg =');

replaceOnce(/<script src="https:\/\/cdn\.tailwindcss\.com"><\/script>/, '<link rel="stylesheet" href="vendor/tailwind.css" />');
replaceOnce(/<script>\s*tailwind\.config = [\s\S]*?<\/script>/, '');
replaceOnce(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com" \/>\s*<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin \/>\s*<link href="https:\/\/fonts\.googleapis\.com[^>]*\/>/, '<link rel="stylesheet" href="vendor/inter.css" />');
replaceOnce(/<script src="https:\/\/cdnjs[^"]*jspdf\.umd\.min\.js"><\/script>/, '<script src="vendor/jspdf.umd.min.js"></script>');
replaceOnce(/<script src="https:\/\/cdnjs[^"]*xlsx\.full\.min\.js"><\/script>/, '<script src="vendor/xlsx.full.min.js"></script>');
replaceOnce(/<meta charset="UTF-8" \/>/, `<meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'" />`);
fs.writeFileSync(path.join(out, 'index.html'), html);

fs.copyFileSync(mod('jspdf/dist/jspdf.umd.min.js'), path.join(vendor, 'jspdf.umd.min.js'));
fs.copyFileSync(mod('xlsx/dist/xlsx.full.min.js'), path.join(vendor, 'xlsx.full.min.js'));
for (const file of ['logo.png', 'banner.png']) fs.copyFileSync(path.join(root, file), path.join(out, file));

let fontCss = '';
for (const weight of [400, 500, 600, 700, 800]) {
  for (const subset of ['latin', 'latin-ext']) {
    const file = `inter-${subset}-${weight}-normal.woff2`;
    fs.copyFileSync(mod(`@fontsource/inter/files/${file}`), path.join(vendor, 'files', file));
    const range = subset === 'latin' ? 'U+0000-00FF, U+2000-206F' : 'U+0100-024F';
    fontCss += `@font-face{font-family:'Inter';font-weight:${weight};font-display:swap;src:url(files/${file}) format('woff2');unicode-range:${range};}\n`;
  }
}
fs.writeFileSync(path.join(vendor, 'inter.css'), fontCss);

const tmpConfig = path.join(out, 'tailwind.tmp.js');
const tmpCss = path.join(out, 'tailwind.tmp.css');
fs.writeFileSync(tmpConfig, `${theme}\nmodule.exports = { ...cfg, content: [${JSON.stringify(path.join(out, 'index.html').replace(/\\/g, '/'))}] };\n`);
fs.writeFileSync(tmpCss, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(process.execPath, [mod('tailwindcss/lib/cli.js'), '-c', tmpConfig, '-i', tmpCss, '-o', path.join(vendor, 'tailwind.css'), '--minify'], { stdio: 'inherit' });
fs.rmSync(tmpConfig);
fs.rmSync(tmpCss);
