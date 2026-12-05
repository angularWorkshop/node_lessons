import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.ts';
import { checkContract, ERROR_REF, type OpenApiDoc, type OpenApiOperation } from '../src/contract.ts';
import { createDb } from '../src/db.ts';

const json = (schema: Record<string, unknown>) => ({ description: 'ok', content: { 'application/json': { schema } } });
const error = json({ $ref: ERROR_REF });
const idParam = [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }];

/** Эталон: всё описано. Каждый тест портит одну деталь. */
function fixture(): { paths: Record<string, Record<string, OpenApiOperation>> } {
  return {
    paths: {
      '/things': {
        post: {
          summary: 'Создать',
          tags: ['things'],
          requestBody: json({ type: 'object' }),
          responses: { 201: json({ type: 'object' }), 400: error },
        },
      },
      '/things/{id}': {
        get: { summary: 'Получить', tags: ['things'], parameters: idParam, responses: { 200: json({ type: 'object' }), 400: error, 404: error } },
        delete: { summary: 'Удалить', tags: ['things'], parameters: idParam, responses: { 204: { description: 'deleted' }, 400: error, 404: error } },
      },
    },
  };
}

describe('checkContract', () => {
  it('полностью описанная спецификация — проблем нет (204 без тела — норма)', () => {
    assert.deepEqual(checkContract(fixture()), []);
  });

  it('нет summary и тегов', () => {
    const spec = fixture();
    delete spec.paths['/things/{id}'].get.summary;
    spec.paths['/things/{id}'].get.tags = [];
    assert.deepEqual(checkContract(spec), ['GET /things/{id}: no summary', 'GET /things/{id}: no tags']);
  });

  it('нет успешного ответа или у него нет схемы', () => {
    const spec = fixture();
    spec.paths['/things'].post.responses = { 400: error };
    spec.paths['/things/{id}'].get.responses = { 200: { description: 'Default Response' }, 400: error, 404: error };
    assert.deepEqual(checkContract(spec), ['POST /things: no success response', 'GET /things/{id}: response 200 has no schema']);
  });

  it('ошибка описана не общей схемой Error', () => {
    const spec = fixture();
    spec.paths['/things/{id}'].get.responses!['404'] = json({ type: 'object', properties: { message: { type: 'string' } } });
    spec.paths['/things/{id}'].delete.responses!['400'] = { description: 'bad' };
    assert.deepEqual(checkContract(spec), [
      'GET /things/{id}: response 404 must use Error schema',
      'DELETE /things/{id}: response 400 must use Error schema',
    ]);
  });

  it('есть что валидировать — нужен 400; есть {id} в пути — нужен 404', () => {
    const spec = fixture();
    delete spec.paths['/things'].post.responses!['400'];
    delete spec.paths['/things/{id}'].delete.responses!['404'];
    assert.deepEqual(checkContract(spec), ['POST /things: no 400 response', 'DELETE /things/{id}: no 404 response']);
  });

  it('пустая операция — все нарушения разом', () => {
    const spec: OpenApiDoc = { paths: { '/x/{id}': { patch: { parameters: idParam } } } };
    assert.deepEqual(checkContract(spec), [
      'PATCH /x/{id}: no summary',
      'PATCH /x/{id}: no tags',
      'PATCH /x/{id}: no success response',
      'PATCH /x/{id}: no 400 response',
      'PATCH /x/{id}: no 404 response',
    ]);
  });
});

describe('контракт приложения', () => {
  it('спецификация API бронирований проходит checkContract без замечаний', async () => {
    const db = await createDb();
    const app = buildApp(db);
    try {
      await app.ready();
      const spec = app.swagger() as unknown as OpenApiDoc;
      assert.deepEqual(checkContract(spec), []);
      const operations = Object.entries(spec.paths ?? {}).flatMap(([path, item]) => Object.keys(item).map((m) => `${m.toUpperCase()} ${path}`));
      assert.deepEqual(operations.sort(), [
        'DELETE /bookings/{id}',
        'DELETE /rooms/{id}',
        'GET /bookings/{id}',
        'GET /rooms',
        'GET /rooms/{id}',
        'PATCH /rooms/{id}',
        'POST /bookings',
        'POST /rooms',
      ]);
    } finally {
      await app.close();
      await db.$client.close();
    }
  });
});
