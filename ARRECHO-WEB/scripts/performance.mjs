import { readFile, stat } from 'node:fs/promises';
import { resolve, dirname, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
const dist = resolve('dist');
const kib = (n) => (n / 1024).toFixed(1) + ' KiB';
async function asset(path) {
  const file = resolve(dist, '.' + path);
  if (!file.startsWith(dist + sep)) throw Error('Asset fuera de dist.');
  return { file, bytes: await readFile(file) };
}
async function staticGraph(entries) {
  const visited = new Set();
  let total = 0;
  async function walk(path) {
    if (visited.has(path) || !path.startsWith('/_astro/')) return;
    visited.add(path);
    const { bytes } = await asset(path);
    total += gzipSync(bytes).length;
    const code = bytes.toString();
    const imports = [
      ...code.matchAll(
        /\b(?:import|export)\s*[^;]*?\bfrom\s*["']([^"']+\.js)["']/g,
      ),
      ...code.matchAll(/\bimport\s*["']([^"']+\.js)["']/g),
    ];
    for (const match of imports) {
      const child =
        '/' +
        resolve(dirname(resolve(dist, '.' + path)), match[1])
          .slice(dist.length + 1)
          .split(sep)
          .join('/');
      await walk(child);
    }
  }
  for (const path of entries) await walk(path);
  return total;
}
let failed = false;
for (const route of ['/', '/catalogo', '/ar', '/armar-tote', '/carrito']) {
  const { bytes } = await asset(
      route === '/' ? '/index.html' : route + '/index.html',
    ),
    html = bytes.toString();
  const styles = [...html.matchAll(/<link\b[^>]*href="([^"]+\.css)"/g)].map(
    (m) => m[1],
  );
  const scripts = [
    ...html.matchAll(/<script\b[^>]*src="([^"]+)"/g),
    ...html.matchAll(/(?:component-url|renderer-url)="([^"]+)"/g),
  ].map((m) => m[1]);
  let css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].reduce(
    (n, m) => n + gzipSync(m[1]).length,
    0,
  );
  for (const path of new Set(styles))
    css += gzipSync((await asset(path)).bytes).length;
  const js = await staticGraph(scripts);
  const fonts = [...html.matchAll(/<link\b[^>]*as="font"[^>]*href="([^"]+)"/g)];
  let fontBytes = 0;
  for (const m of fonts)
    fontBytes += (await stat((await asset(m[1])).file)).size;
  if (
    html.includes('fonts.googleapis.com') ||
    html.includes('fonts.gstatic.com')
  ) {
    console.error(route + ': dependencia externa de fuentes.');
    failed = true;
  }
  // The home page includes a pinned three-scene SVG story and responsive art
  // direction. Keep the additional budget route-specific; other routes stay at 18 KiB.
  const cssBudget = (route === '/' ? 20.5 : route === '/ar' ? 19 : 18) * 1024;
  if (css > cssBudget || js > 60 * 1024 || fontBytes > 60 * 1024) {
    console.error(
      route + ': supera el presupuesto de CSS, JS o fuentes precargadas.',
    );
    failed = true;
  }
  console.log(
    `${route.padEnd(14)} HTML gzip ${kib(gzipSync(bytes).length)} | CSS gzip ${kib(css)} | JS gzip estimado ${kib(js)} | fuentes preload ${kib(fontBytes)}`,
  );
}
console.log(
  'JS: grafo estático y todas las islas de la ruta; excluye imports dinámicos como GSAP y captura. Las fuentes WOFF2 ya están comprimidas. No es una medición de LCP ni de red móvil real.',
);
if (failed) process.exitCode = 1;
