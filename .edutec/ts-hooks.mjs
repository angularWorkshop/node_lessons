/**
 * Хуки загрузчика модулей Node (работают в отдельном потоке, см. ts-loader.mjs).
 *
 * load:    файлы .ts вне node_modules → ts.transpileModule с emitDecoratorMetadata.
 *          Проверки типов здесь нет — её делает `npm run typecheck` (tsc --noEmit).
 * resolve: EDUTEC_SWAP='{"src/a.ts":"test/mutants/a.ts"}' — подмена модуля по пути
 *          (только для проверочных тестов: «ловят ли твои тесты сломанную версию»).
 */
import { readFile } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const compilerOptions = {
  module: ts.ModuleKind.ESNext,
  target: ts.ScriptTarget.ES2022,
  experimentalDecorators: true,
  emitDecoratorMetadata: true,
  useDefineForClassFields: true,
  inlineSourceMap: true,
  inlineSources: true,
};

const swaps = new Map(
  Object.entries(JSON.parse(process.env.EDUTEC_SWAP || '{}')).map(([from, to]) => [
    pathToFileURL(resolvePath(from)).href,
    pathToFileURL(resolvePath(to)).href,
  ]),
);

export async function resolve(specifier, context, nextResolve) {
  const result = await nextResolve(specifier, context);
  const swapped = swaps.get(result.url);
  return swapped ? { ...result, url: swapped } : result;
}

export async function load(url, context, nextLoad) {
  // pathname, а не url: у адреса может быть ?query (import('./a.ts?v=2') — свежая копия модуля).
  const { protocol, pathname } = new URL(url);
  if (protocol !== 'file:' || !pathname.endsWith('.ts') || pathname.includes('/node_modules/')) {
    return nextLoad(url, context);
  }
  const fileName = fileURLToPath(url);
  const source = await readFile(fileName, 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions, fileName });
  return { format: 'module', source: outputText, shortCircuit: true };
}
