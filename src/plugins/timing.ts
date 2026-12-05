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
 * Замер времени обработки запроса тремя хуками:
 *  - onRequest  — запомнить момент начала;
 *  - onSend     — поставить заголовок Server-Timing (позже уже нельзя: заголовки уходят клиенту);
 *  - onResponse — ответ уже отправлен: записать медленный запрос в лог.
 * fp — чтобы хуки попали в корень и действовали на маршруты всех плагинов.
 */
const timingPlugin = fp<TimingOptions>(
  async (app, opts) => {
    const slowRequestMs = opts.slowRequestMs ?? 1000;

    // Декоратор запроса с начальным значением: Fastify заранее знает форму объекта request.
    app.decorateRequest('startTime', 0);

    app.addHook('onRequest', async (request) => {
      request.startTime = performance.now();
    });

    app.addHook('onSend', async (request, reply) => {
      const duration = performance.now() - request.startTime;
      reply.header('server-timing', `total;dur=${duration.toFixed(1)}`);
    });

    app.addHook('onResponse', async (request, reply) => {
      const durationMs = Math.round(performance.now() - request.startTime);
      if (durationMs >= slowRequestMs) {
        request.log.warn(
          { durationMs, method: request.method, url: request.url, statusCode: reply.statusCode },
          'slow request',
        );
      }
    });
  },
  { name: 'timing', fastify: '5.x' },
);

export default timingPlugin;
