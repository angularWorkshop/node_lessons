import { defineConfig } from 'drizzle-kit';

/**
 * Конфиг drizzle-kit: откуда брать схему и куда класть сгенерированные миграции.
 * drizzle-kit — отдельный dev-пакет, в зависимости упражнения он не входит: миграции уже лежат в drizzle/.
 * Чтобы сгенерировать новую (локально): npm i -D drizzle-kit, затем
 *   npx drizzle-kit generate --name <имя>   — миграция по изменениям src/schema.ts
 *   npx drizzle-kit generate --custom       — пустой файл для своего SQL (как 0001_no_overlap)
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  out: './drizzle',
});
