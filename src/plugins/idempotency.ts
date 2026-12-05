import type { FastifyPluginAsync } from 'fastify';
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
 * TODO: app.decorate('idempotency', new IdempotencyStore()) и обёртка fp(…, { name: 'idempotency', fastify: '5.x' }).
 */
const idempotencyPlugin: FastifyPluginAsync = async (app) => {
  void app;
  void IdempotencyStore;
};

export default idempotencyPlugin;
