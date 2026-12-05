import { createHash } from 'node:crypto';
import { AppError, ValidationError } from './domain-errors.ts';

export interface StoredResponse {
  status: number;
  body: unknown;
  headers: Record<string, string>;
}

interface Entry {
  fingerprint: string;
  response: StoredResponse;
}

/**
 * Хранилище ключей идемпотентности (заголовок Idempotency-Key) для неидемпотентного POST.
 * Клиент повторил запрос с тем же ключом (например, после обрыва сети) — отдаём сохранённый ответ,
 * второй комнаты не создаём. Тот же ключ с другим телом — ошибка клиента (422).
 * В памяти и без TTL — для учебного примера; в проде это таблица или Redis с истечением.
 */
export class IdempotencyStore {
  private entries = new Map<string, Entry>();

  static fingerprint(body: unknown): string {
    return createHash('sha256').update(JSON.stringify(body)).digest('hex');
  }

  static validateKey(key: string): void {
    if (key.length < 1 || key.length > 255 || !/^[\x21-\x7e]+$/.test(key)) {
      throw new ValidationError('Invalid Idempotency-Key', [
        { field: 'Idempotency-Key', message: 'must be 1..255 printable ASCII characters' },
      ]);
    }
  }

  /** Сохранённый ответ для ключа или undefined; 422, если ключ уже был с другим телом. */
  lookup(key: string, fingerprint: string): StoredResponse | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.fingerprint !== fingerprint) {
      throw new AppError('Idempotency-Key was already used with a different request body', {
        code: 'IDEMPOTENCY_KEY_REUSED',
        status: 422,
      });
    }
    return entry.response;
  }

  save(key: string, fingerprint: string, response: StoredResponse): void {
    this.entries.set(key, { fingerprint, response });
  }
}
