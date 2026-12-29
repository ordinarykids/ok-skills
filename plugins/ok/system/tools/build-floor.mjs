// Builds js/ok.floor.js, one plain script, from src/floor.js with Three.js and Rapier inside it. Only needed when src/ changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src/floor.js', import.meta.url)), out = fileURLToPath(new URL('../js/ok.floor.js', import.meta.url));
export async function source() {
  const { build } = await import('esbuild'), read = (name) => JSON.parse(readFileSync(createRequire(import.meta.url).resolve(name).split('node_modules')[0] + `node_modules/${name}/package.json`, 'utf8')).version;
  const banner = `/* OK floor: a page that is also a floor. Built from src/floor.js.
   Holds three.js ${read('three')}, copyright 2010-2026 three.js authors, MIT licence, https://threejs.org
   and Rapier ${read('@dimforge/rapier3d-compat')}, copyright 2020 Dimforge EURL, Apache License 2.0, https://rapier.rs */`;
  const { outputFiles } = await build({ entryPoints: [src], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', legalComments: 'none', charset: 'utf8', logLevel: 'error' });
  return banner + '\n' + outputFiles[0].text.replaceAll('</script', '<\\/script');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const text = await source(); writeFileSync(out, text); console.log(`${out}\n${(text.length / 1e6).toFixed(1)} MB`); }
