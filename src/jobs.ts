import type { FastifyBaseLogger } from 'fastify';
import type { Clock } from './clock.ts';

export type JobHandler = (payload: unknown) => void | Promise<void>;
export type JobLogger = Pick<FastifyBaseLogger, 'info' | 'warn' | 'error'>;

export interface RetryPolicy {
  /** Сколько всего попыток, включая первую. */
  maxAttempts: number;
  /** Задержка перед второй попыткой; дальше удваивается. */
  baseMs: number;
  /** Потолок задержки. */
  maxMs: number;
  /** Full jitter: случайная задержка от 0 до экспоненциальной — чтобы клиенты не ретраили хором. */
  jitter: boolean;
}

export const DEFAULT_RETRY: RetryPolicy = { maxAttempts: 5, baseMs: 1000, maxMs: 60_000, jitter: true };

/** Ошибка, которую бессмысленно повторять (нет адресата, битые данные): задача сразу уходит в dead. */
export class PermanentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermanentError';
  }
}

/**
 * TODO: задержка перед следующей попыткой после неудачной попытки номер attempt (1, 2, 3…):
 * baseMs * 2^(attempt-1), не больше maxMs; с jitter — Math.floor(random() * задержка).
 */
export function backoffDelay(
  attempt: number,
  policy: Pick<RetryPolicy, 'baseMs' | 'maxMs' | 'jitter'>,
  random: () => number = Math.random,
): number {
  void [attempt, policy, random];
  throw new Error('Not implemented');
}

export interface DeadJob {
  id: number;
  type: string;
  payload: unknown;
  attempts: number;
  lastError: string;
}

export interface QueueOptions {
  retry?: Partial<RetryPolicy>;
  random?: () => number;
}

interface Job {
  id: number;
  key?: string;
  type: string;
  payload: unknown;
  runAt: number;
  timer?: unknown;
}

/**
 * Очередь отложенных задач в памяти процесса: задача выполняется в runAt, не блокируя запрос,
 * который её поставил. Ошибка задачи логируется и не роняет ни очередь, ни процесс.
 *
 * TODO: повторы. Упавшая задача планируется снова через backoffDelay(попытка, политика, random)
 * с warn-логом { attempt, delayMs }. Исчерпала maxAttempts или упала с PermanentError — в dead()
 * с attempts и lastError, error-лог. Политика: { ...DEFAULT_RETRY, ...options.retry }.
 */
export class JobQueue {
  private seq = 0;
  private readonly handlers = new Map<string, JobHandler>();
  /** Только запланированные задачи; выполненные и отменённые удаляются — память не растёт. */
  private readonly scheduled = new Map<number, Job>();
  private stopped = false;

  constructor(
    private readonly clock: Clock,
    private readonly log: JobLogger,
    options: QueueOptions = {},
  ) {
    void options;
  }

  register(type: string, handler: JobHandler): void {
    this.handlers.set(type, handler);
  }

  /** Ставит задачу на время runAt. Задача с тем же key заменяет предыдущую. */
  schedule(type: string, payload: unknown, runAt: Date, key?: string): number {
    if (this.stopped) throw new Error('Job queue is stopped');
    if (!this.handlers.has(type)) throw new Error(`Unknown job type: ${type}`);
    if (key !== undefined) this.cancelByKey(key);

    const job: Job = { id: ++this.seq, key, type, payload, runAt: runAt.getTime() };
    this.scheduled.set(job.id, job);
    this.arm(job);
    return job.id;
  }

  cancelByKey(key: string): boolean {
    for (const job of this.scheduled.values()) {
      if (job.key === key) {
        this.clock.clearTimeout(job.timer);
        this.scheduled.delete(job.id);
        return true;
      }
    }
    return false;
  }

  /** Сколько задач ждут своего времени. */
  get size(): number {
    return this.scheduled.size;
  }

  /** TODO: задачи, которые не удалось выполнить, — для разбора и ручного перезапуска. */
  dead(): DeadJob[] {
    return [];
  }

  /** Снимает все таймеры — вызывается из onClose, чтобы процесс мог завершиться. */
  stop(): void {
    this.stopped = true;
    for (const job of this.scheduled.values()) this.clock.clearTimeout(job.timer);
    this.scheduled.clear();
  }

  private arm(job: Job): void {
    const delay = Math.max(0, job.runAt - this.clock.now());
    job.timer = this.clock.setTimeout(() => void this.run(job), delay);
  }

  private async run(job: Job): Promise<void> {
    this.scheduled.delete(job.id);
    const handler = this.handlers.get(job.type)!;
    try {
      await handler(job.payload);
      this.log.info({ jobId: job.id, type: job.type }, 'job done');
    } catch (err) {
      this.log.error({ err, jobId: job.id, type: job.type }, 'job failed');
    }
  }
}
