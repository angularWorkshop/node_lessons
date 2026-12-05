import type { FastifyBaseLogger } from 'fastify';
import type { Clock } from './clock.ts';

export type JobHandler = (payload: unknown) => void | Promise<void>;
export type JobLogger = Pick<FastifyBaseLogger, 'info' | 'warn' | 'error'>;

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
 * Ограничение: задачи живут в памяти и теряются при перезапуске (см. теорию).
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
  ) {}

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
