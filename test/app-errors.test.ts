import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AppError, NotFoundError, toErrorResponse, ValidationError } from '../src/errors.ts';

describe('классы ошибок', () => {
  it('NotFoundError — это AppError и Error с кодом и статусом', () => {
    const err = new NotFoundError('Room', 42);
    assert.ok(err instanceof NotFoundError);
    assert.ok(err instanceof AppError);
    assert.ok(err instanceof Error);
    assert.equal(err.name, 'NotFoundError');
    assert.equal(err.code, 'NOT_FOUND');
    assert.equal(err.status, 404);
    assert.equal(err.message, 'Room 42 not found');
    assert.ok(err.stack, 'у ошибки должен быть стек');
  });

  it('ValidationError хранит details', () => {
    const err = new ValidationError('Invalid room', [{ field: 'capacity', message: 'must be > 0' }]);
    assert.equal(err.name, 'ValidationError');
    assert.equal(err.code, 'VALIDATION');
    assert.equal(err.status, 400);
    assert.deepEqual(err.details, [{ field: 'capacity', message: 'must be > 0' }]);
  });

  it('исходная ошибка сохраняется в cause', () => {
    const low = new Error('ECONNRESET');
    const err = new NotFoundError('Room', 1, { cause: low });
    assert.equal(err.cause, low);
  });
});

describe('toErrorResponse', () => {
  it('AppError отдаётся со своим статусом, кодом и сообщением', () => {
    assert.deepEqual(toErrorResponse(new NotFoundError('Room', 7)), {
      status: 404,
      body: { error: { code: 'NOT_FOUND', message: 'Room 7 not found' } },
    });
  });

  it('details попадают в ответ, если есть', () => {
    assert.deepEqual(toErrorResponse(new ValidationError('Bad', { field: 'name' })), {
      status: 400,
      body: { error: { code: 'VALIDATION', message: 'Bad', details: { field: 'name' } } },
    });
  });

  it('неизвестная ошибка — 500 без утечки внутренностей', () => {
    const res = toErrorResponse(new Error('relation "users" does not exist at /srv/app/db.ts:42'));
    assert.deepEqual(res, { status: 500, body: { error: { code: 'INTERNAL', message: 'Internal Server Error' } } });
  });

  it('брошенная не-ошибка (строка, undefined) тоже превращается в 500', () => {
    assert.equal(toErrorResponse('oops').status, 500);
    assert.equal(toErrorResponse(undefined).status, 500);
    assert.equal(toErrorResponse({ status: 404 }).status, 500);
  });
});

