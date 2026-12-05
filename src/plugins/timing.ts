import { performance } from 'node:perf_hooks';
import fp from 'fastify-plugin';

declare module 'fastify' {
  interface FastifyRequest {
    /** Момент начала обработки (performance.now()), ставит хук onRequest. */
    startTime: number;
  }
}

export interface TimingOptions {
  /** С какой длительности (мс) запрос считается медленным и пишется в лог warn. */
  slowRequestMs?: number;
}

/**
 * Замер времени обработки запроса тремя хуками.
 * TODO:
 *  - app.decorateRequest('startTime', 0);
 *  - onRequest  — request.startTime = performance.now();
 *  - onSend     — reply.header('server-timing', `total;dur=${длительность.toFixed(1)}`)
 *                 (в onResponse уже поздно: заголовки к тому моменту отправлены);
 *  - onResponse — если длительность ≥ slowRequestMs (по умолчанию 1000):
 *                 request.log.warn({ durationMs, method, url, statusCode }, 'slow request').
 */
const timingPlugin = fp<TimingOptions>(
  async (app, opts) => {
    void app;
    void opts;
    void performance;
  },
  { name: 'timing', fastify: '5.x' },
);

export default timingPlugin;
