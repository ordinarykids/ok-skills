// Builds js/ok.weight.js, one plain script, from src/weight.js with Planck inside it. Only needed when src/ changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src/weight.js', import.meta.url)), out = fileURLToPath(new URL('../js/ok.weight.js', import.meta.url));
export async function source() {
  const { build } = await import('esbuild'), { version } = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('planck').split('node_modules')[0] + 'node_modules/planck/package.json', 'utf8'));
  const banner = `/* OK weight: flat things that fall, roll and come to rest. Built from src/weight.js.
   Holds Planck ${version}, copyright Erin Catto and Ali Shakiba, MIT licence, https://piqnt.com/planck.js */`;
  const { outputFiles } = await build({ entryPoints: [src], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022', legalComments: 'none', charset: 'utf8', logLevel: 'error' });
  return banner + '\n' + outputFiles[0].text.replaceAll('</script', '<\\/script');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const text = await source(); writeFileSync(out, text); console.log(`${out}\n${Math.round(text.length / 1000)} KB`); }
