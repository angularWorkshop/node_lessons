import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createApp } from '../src/app.factory.ts';
import { AppModule } from '../src/app.module.ts';

let app: NestFastifyApplication;
let doc: any;
before(async () => {
  app = await createApp(AppModule);
  const res = await app.inject({ method: 'GET', url: '/docs-json' });
  doc = res.statusCode === 200 ? res.json() : {};
});
after(async () => {
  await app.close();
});

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });

describe('документ OpenAPI', () => {
  it('/docs-json: заголовок и версия', () => {
    assert.equal(doc.info?.title, 'API бронирования переговорок');
    assert.equal(doc.info?.version, '1.0');
  });

  it('/docs отдаёт HTML со Swagger UI', async () => {
    const res = await app.inject({ method: 'GET', url: '/docs' });
    assert.equal(res.statusCode, 200);
    assert.match(String(res.headers['content-type']), /text\/html/);
  });

  it('у /rooms есть GET и POST с тегом rooms', () => {
    assert.deepEqual(doc.paths?.['/rooms']?.get?.tags, ['rooms']);
    assert.deepEqual(doc.paths?.['/rooms']?.post?.tags, ['rooms']);
  });
});

describe('схемы DTO', () => {
  it('CreateRoomDto: name и capacity обязательны, floor — нет', () => {
    assert.deepEqual([...(doc.components?.schemas?.CreateRoomDto?.required ?? [])].sort(), ['capacity', 'name']);
  });

  it('ограничения из правил видны в схеме: capacity 1..100, пример', () => {
    const capacity = doc.components?.schemas?.CreateRoomDto?.properties?.capacity;
    assert.equal(capacity?.minimum, 1);
    assert.equal(capacity?.maximum, 100);
    assert.equal(capacity?.example, 6);
  });
});

describe('ответы и безопасность', () => {
  it('GET /rooms → 200: массив RoomDto', () => {
    const schema = doc.paths?.['/rooms']?.get?.responses?.['200']?.content?.['application/json']?.schema;
    assert.deepEqual(schema, { type: 'array', items: ref('RoomDto') });
  });

  it('POST /rooms → 201 RoomDto и описанный 409', () => {
    const responses = doc.paths?.['/rooms']?.post?.responses ?? {};
    assert.deepEqual(responses['201']?.content?.['application/json']?.schema, ref('RoomDto'));
    assert.ok(responses['409'], 'нужен ответ 409');
  });

  it('POST /rooms требует Bearer-токен', () => {
    assert.deepEqual(doc.paths?.['/rooms']?.post?.security, [{ bearer: [] }]);
    assert.equal(doc.components?.securitySchemes?.bearer?.scheme, 'bearer');
  });
});
