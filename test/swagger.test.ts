import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';

interface Operation {
  summary?: string;
  tags?: string[];
  parameters?: Array<{ name: string; in: string; required?: boolean; schema: Record<string, unknown> }>;
  requestBody?: { content: Record<string, { schema: Record<string, any> }> };
  responses: Record<string, { description?: string; content?: Record<string, { schema: Record<string, any> }> }>;
}
interface Spec {
  openapi: string;
  info: { title: string; version: string };
  paths: Record<string, Record<string, Operation>>;
  components?: { schemas?: Record<string, Record<string, any>> };
}

// Спецификация не меняется между тестами: одно приложение на весь файл.
let db: Db;
let app: FastifyInstance;
let spec: Spec;

before(async () => {
  db = await createDb();
  app = buildApp(db);
  const res = await app.inject({ url: '/docs/json' });
  assert.equal(res.statusCode, 200, `GET /docs/json → ${res.statusCode}`);
  spec = res.json();
});

after(async () => {
  await app.close();
  await db.$client.close();
});

const op = (path: string, method: string) => {
  const operation = spec.paths[path]?.[method];
  assert.ok(operation, `в спецификации нет ${method.toUpperCase()} ${path}`);
  return operation;
};
const responseSchema = (operation: Operation, status: string) => operation.responses[status]?.content?.['application/json']?.schema;
const ERROR_REF = '#/components/schemas/Error';

describe('спецификация', () => {
  it('GET /docs/json — OpenAPI 3 с названием и версией API', () => {
    assert.match(spec.openapi, /^3\./);
    assert.equal(spec.info.title, 'Rooms API');
    assert.equal(spec.info.version, '1.0.0');
  });

  it('все маршруты API в paths, параметры пути в формате {id}', () => {
    assert.deepEqual(Object.keys(spec.paths['/rooms'] ?? {}).sort(), ['get', 'post']);
    assert.deepEqual(Object.keys(spec.paths['/rooms/{id}'] ?? {}).sort(), ['delete', 'get', 'patch']);
    assert.ok(spec.paths['/bookings']?.post);
    assert.ok(spec.paths['/bookings/{id}']?.get);
  });

  it('служебные маршруты (/health, /docs) в контракт не попадают', () => {
    const paths = Object.keys(spec.paths);
    assert.equal(paths.includes('/health'), false);
    assert.equal(paths.some((p) => p.startsWith('/docs')), false);
  });

  it('тело POST /rooms описано схемой: обязательные поля, лимиты, без лишних полей', () => {
    const body = op('/rooms', 'post').requestBody?.content['application/json'].schema;
    assert.ok(body);
    assert.deepEqual([...body.required].sort(), ['capacity', 'name']);
    assert.equal(body.additionalProperties, false);
    assert.equal(body.properties.name.maxLength, 100);
  });

  it('query GET /rooms: minCapacity, limit, offset — необязательные параметры', () => {
    const params = op('/rooms', 'get').parameters ?? [];
    const query = params.filter((p) => p.in === 'query');
    assert.deepEqual(query.map((p) => p.name).sort(), ['limit', 'minCapacity', 'offset']);
    assert.ok(query.every((p) => !p.required), JSON.stringify(query));
  });
});

describe('маршруты комнат', () => {
  it('у каждой операции /rooms есть summary и тег rooms', () => {
    for (const [path, methods] of Object.entries(spec.paths).filter(([p]) => p.startsWith('/rooms'))) {
      for (const [method, operation] of Object.entries(methods)) {
        assert.ok(operation.summary, `${method.toUpperCase()} ${path}: нет summary`);
        assert.deepEqual(operation.tags, ['rooms'], `${method.toUpperCase()} ${path}: тег`);
      }
    }
  });

  it('успешные ответы описаны схемой Room', () => {
    const created = responseSchema(op('/rooms', 'post'), '201');
    assert.deepEqual(Object.keys(created?.properties ?? {}).sort(), ['capacity', 'id', 'name']);
    assert.ok(responseSchema(op('/rooms/{id}', 'get'), '200'));
    assert.ok(op('/rooms/{id}', 'delete').responses['204'], 'DELETE: нет ответа 204');
  });

  it('ошибки ссылаются на общую схему Error из components', () => {
    assert.equal(responseSchema(op('/rooms', 'post'), '409')?.$ref, ERROR_REF);
    assert.equal(responseSchema(op('/rooms/{id}', 'get'), '404')?.$ref, ERROR_REF);
    assert.equal(responseSchema(op('/rooms', 'post'), '400')?.$ref, ERROR_REF);
    const error = spec.components?.schemas?.Error;
    assert.ok(error, 'нет components.schemas.Error');
    assert.deepEqual([...error.properties.error.required].sort(), ['code', 'details', 'message']);
  });
});

describe('Swagger UI и само API', () => {
  it('GET /docs отдаёт HTML-страницу', async () => {
    const res = await app.inject({ url: '/docs' });
    assert.equal(res.statusCode, 200);
    assert.match(String(res.headers['content-type']), /text\/html/);
  });

  it('схемы ответов не ломают API: 201 и ошибка 404 в едином формате', async () => {
    const created = await app.inject({ method: 'POST', url: '/rooms', payload: { name: 'Альфа', capacity: 4 } });
    assert.equal(created.statusCode, 201);
    assert.deepEqual(created.json(), { id: 1, name: 'Альфа', capacity: 4 });
    const missing = await app.inject({ url: '/rooms/99' });
    assert.equal(missing.statusCode, 404);
    assert.deepEqual(missing.json(), { error: { code: 'NOT_FOUND', message: 'Room 99 not found', details: [] } });
  });
});
