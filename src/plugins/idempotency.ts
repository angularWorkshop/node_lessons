import fp from 'fastify-plugin';
import { IdempotencyStore } from '../idempotency.ts';

declare module 'fastify' {
  interface FastifyInstance {
    /**
     * Есть только там, где зарегистрирован плагин idempotency (у нас — внутри плагина комнат).
     * TypeScript инкапсуляцию не видит: тип объявлен глобально, а в рантайме у корня его нет.
     */
    idempotency: IdempotencyStore;
  }
}

/**
 * Хранилище ключей Idempotency-Key как декоратор app.idempotency.
 * fp снимает инкапсуляцию на ОДИН уровень: декоратор попадает в того, кто зарегистрировал плагин.
 * Зарегистрировали на корне — виден всем; внутри плагина комнат — только комнатам.
 */
const idempotencyPlugin = fp(
  async (app) => {
    app.decorate('idempotency', new IdempotencyStore());
  },
  { name: 'idempotency', fastify: '5.x' },
);

export default idempotencyPlugin;
