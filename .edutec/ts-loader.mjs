/**
 * Подключает загрузчик TypeScript для Nest: `node --import ./.edutec/ts-loader.mjs файл.ts`.
 *
 * Почему не tsx: Nest находит зависимости по типам параметров конструктора, а эти типы
 * попадают в рантайм только через `emitDecoratorMetadata`. esbuild (внутри tsx) такие
 * метаданные не генерирует → Nest молча подставляет undefined вместо сервиса.
 * Поэтому .ts здесь переводит в JS сам компилятор TypeScript (ts.transpileModule) —
 * чистый JS, без нативных модулей и без шага сборки. Файл не трогай.
 */
import { register } from 'node:module';

register('./ts-hooks.mjs', import.meta.url);
