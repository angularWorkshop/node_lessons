import type { FastifyBaseLogger } from 'fastify';
import type { Clock } from './clock.ts';

export type JobHandler = (payload: unknown) => void | Promise<void>;
export type JobLogger = Pick<FastifyBaseLogger, 'info' | 'warn' | 'error'>;

/**
 * Очередь отложенных задач в памяти процесса: задача выполняется в runAt, не блокируя запрос,
 * который её поставил. Ошибка задачи логируется и не роняет ни очередь, ни процесс.
 *
 * Время и таймеры — только через this.clock (now / setTimeout / clearTimeout), не через глобальные:
 * так тесты управляют временем.
 */
export class JobQueue {
  private readonly handlers = new Map<string, JobHandler>();

  constructor(
    private readonly clock: Clock,
    private readonly log: JobLogger,
  ) {}

  register(type: string, handler: JobHandler): void {
    this.handlers.set(type, handler);
  }

  /**
   * TODO: поставить задачу на время runAt (в прошлом — выполнить как можно скорее).
   * Неизвестный type — Error('Unknown job type: ...'). Задача с тем же key заменяет предыдущую.
   * Возвращает id задачи.
   */
  schedule(type: string, payload: unknown, runAt: Date, key?: string): number {
    void [type, payload, runAt, key, this.clock, this.log];
    throw new Error('Not implemented');
  }

  /** TODO: отменить запланированную задачу с этим key (снять таймер). */
  cancelByKey(key: string): boolean {
    void key;
    return false;
  }

  /** TODO: сколько задач ждут своего времени. */
  get size(): number {
    return 0;
  }

  /** TODO: снять все таймеры — вызывается из onClose, чтобы процесс мог завершиться. */
  stop(): void {}
}
