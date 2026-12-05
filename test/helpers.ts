/**
 * Помощники зачётного сьюта S9. Сьют общий для Fastify- и NestJS-варианта: он знает о приложении
 * только то, что написано в CONTRACT.md, — buildApp(options) из src/app.ts, inject() и close().
 */
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.ts';

export const ADMIN = { email: 'admin@example.com', password: 'admin-pass-123' };
export const JWT_SECRET = 'contract-suite-secret-0123456789abcdef';

export interface Res {
  statusCode: number;
  headers: Record<string, unknown>;
  body: string;
  json(): any;
}

interface InjectOptions {
  method: string;
  url: string;
  headers?: Record<string, string>;
  payload?: unknown;
}

interface ContractApp {
  inject(options: InjectOptions): Promise<Res>;
  close(): Promise<unknown>;
}

/** Клиент поверх inject(): метод, путь, токен, тело. */
export class Api {
  constructor(readonly app: ContractApp) {}

  req(method: string, url: string, options: { token?: string; body?: unknown; raw?: string } = {}): Promise<Res> {
    const headers: Record<string, string> = {};
    if (options.token) headers.authorization = `Bearer ${options.token}`;
    let payload: unknown;
    if (options.raw !== undefined) {
      headers['content-type'] = 'application/json';
      payload = options.raw;
    } else if (options.body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(options.body);
    }
    return this.app.inject({ method, url, headers, payload });
  }

  get = (url: string, token?: string) => this.req('GET', url, { token });
  post = (url: string, body: unknown, token?: string) => this.req('POST', url, { body, token });
  del = (url: string, token?: string) => this.req('DELETE', url, { token });

  close(): Promise<unknown> {
    return this.app.close();
  }

  /** Регистрирует нового пользователя и входит; возвращает его токен и данные. */
  async user(prefix = 'user'): Promise<{ token: string; id: number; email: string }> {
    const email = `${prefix}-${uniq()}@example.com`;
    const password = 'password-123';
    const reg = await this.post('/auth/register', { email, password });
    assert.equal(reg.statusCode, 201, `регистрация: ${reg.body}`);
    const token = await this.login(email, password);
    return { token, id: reg.json().id, email };
  }

  async login(email: string, password: string): Promise<string> {
    const res = await this.post('/auth/login', { email, password });
    assert.equal(res.statusCode, 200, `вход: ${res.body}`);
    const { accessToken } = res.json();
    assert.equal(typeof accessToken, 'string');
    return accessToken;
  }

  adminToken(): Promise<string> {
    return this.login(ADMIN.email, ADMIN.password);
  }

  /** Создаёт комнату от имени админа. */
  async room(adminToken: string, extra: Record<string, unknown> = {}): Promise<{ id: number; name: string }> {
    const res = await this.post('/rooms', { name: `Комната ${uniq()}`, capacity: 6, ...extra }, adminToken);
    assert.equal(res.statusCode, 201, `создание комнаты: ${res.body}`);
    return res.json();
  }

  async booking(token: string, roomId: number, startsAt: string, endsAt: string, title = 'Встреча'): Promise<Res> {
    return this.post('/bookings', { roomId, title, startsAt, endsAt }, token);
  }
}

export async function startApp(options: { dataDir?: string } = {}): Promise<Api> {
  // Приведение типа: сьют общий для обоих вариантов и полагается только на контракт.
  const build = buildApp as unknown as (options: object) => Promise<ContractApp>;
  const app = await build({ ...options, jwtSecret: JWT_SECRET, admin: ADMIN, logger: false });
  return new Api(app);
}

let counter = 0;
/** Уникальный суффикс: тесты одного файла делят одну базу и не должны мешать друг другу. */
export function uniq(): string {
  counter += 1;
  return `${process.pid}-${counter}`;
}

/** ISO-время: день `day` января 2031 года, час `hour` (дробный — минуты), UTC. */
export function at(day: number, hour: number): string {
  return new Date(Date.UTC(2031, 0, day, 0, 0, 0) + hour * 3_600_000).toISOString();
}

/** Проверка формата ошибки из контракта. */
export function assertError(res: Res, status: number, code: string): void {
  assert.equal(res.statusCode, status, `ожидался ${status}, пришёл ${res.statusCode}: ${res.body}`);
  let body: any;
  try {
    body = res.json();
  } catch {
    assert.fail(`тело ошибки — не JSON: ${res.body}`);
  }
  assert.ok(body && typeof body.error === 'object' && body.error !== null, `нет поля error: ${res.body}`);
  assert.equal(body.error.code, code, `error.code: ${res.body}`);
  assert.equal(typeof body.error.message, 'string', `error.message должен быть строкой: ${res.body}`);
  if (body.error.details !== undefined) assert.ok(Array.isArray(body.error.details), `error.details должен быть массивом: ${res.body}`);
}

/** Ошибка валидации полей: 400 VALIDATION и непустой details из объектов { field, message }. */
export function assertValidation(res: Res): void {
  assertError(res, 400, 'VALIDATION');
  const { details } = res.json().error;
  assert.ok(Array.isArray(details) && details.length > 0, `для ошибки полей details должен быть непустым массивом: ${res.body}`);
  for (const d of details) {
    assert.ok(
      d !== null && typeof d === 'object' && typeof d.field === 'string' && typeof d.message === 'string',
      `элемент details должен быть объектом { field, message } со строками: ${JSON.stringify(d)}`,
    );
  }
}

/** Обходит все страницы списка и возвращает элементы и число запросов. */
export async function walk(api: Api, url: string, token: string): Promise<{ items: any[]; pages: number }> {
  const items: any[] = [];
  let cursor: string | null = null;
  let pages = 0;
  do {
    const sep = url.includes('?') ? '&' : '?';
    const res = await api.get(cursor ? `${url}${sep}cursor=${encodeURIComponent(cursor)}` : url, token);
    assert.equal(res.statusCode, 200, res.body);
    const body = res.json();
    assert.ok(Array.isArray(body.items), `в ответе нет items: ${res.body}`);
    assert.ok(body.nextCursor === null || typeof body.nextCursor === 'string', `nextCursor — строка или null: ${res.body}`);
    items.push(...body.items);
    cursor = body.nextCursor;
    pages += 1;
    assert.ok(pages < 200, 'пагинация не заканчивается');
  } while (cursor);
  return { items, pages };
}
