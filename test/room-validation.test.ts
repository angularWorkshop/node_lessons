import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateRoomInput } from '../src/rooms.ts';
import { HttpError } from '../src/router.ts';

/** Ловит ошибку валидации и возвращает список полей из details. */
function failedFields(body: unknown, partial: boolean): string[] {
  try {
    if (partial) validateRoomInput(body, true);
    else validateRoomInput(body, false);
  } catch (err) {
    assert.ok(err instanceof HttpError, `ожидалась HttpError, получено ${String(err)}`);
    assert.equal(err.status, 400);
    assert.equal(err.code, 'VALIDATION');
    assert.ok(Array.isArray(err.details), 'details должен быть массивом { field, message }');
    return (err.details as Array<{ field: string }>).map((d) => d.field).sort();
  }
  assert.fail(`тело ${JSON.stringify(body)} должно было не пройти проверку`);
}

describe('validateRoomInput: создание (partial = false)', () => {
  it('принимает корректную комнату и возвращает её', () => {
    assert.deepEqual(validateRoomInput({ name: 'Альфа', capacity: 4, equipment: ['tv'] }, false), {
      name: 'Альфа',
      capacity: 4,
      equipment: ['tv'],
    });
  });

  it('обрезает пробелы в name и ставит equipment = [] по умолчанию', () => {
    assert.deepEqual(validateRoomInput({ name: '  Бета  ', capacity: 8 }, false), {
      name: 'Бета',
      capacity: 8,
      equipment: [],
    });
  });

  it('name и capacity обязательны — обе ошибки сразу', () => {
    assert.deepEqual(failedFields({}, false), ['capacity', 'name']);
  });

  it('проверяет типы и диапазоны', () => {
    const cases: Array<[unknown, string]> = [
      [{ name: '', capacity: 4 }, 'name'],
      [{ name: '   ', capacity: 4 }, 'name'],
      [{ name: 'x'.repeat(101), capacity: 4 }, 'name'],
      [{ name: 42, capacity: 4 }, 'name'],
      [{ name: 'A', capacity: 0 }, 'capacity'],
      [{ name: 'A', capacity: 1001 }, 'capacity'],
      [{ name: 'A', capacity: 2.5 }, 'capacity'],
      [{ name: 'A', capacity: '4' }, 'capacity'],
      [{ name: 'A', capacity: 4, equipment: 'tv' }, 'equipment'],
      [{ name: 'A', capacity: 4, equipment: [''] }, 'equipment'],
      [{ name: 'A', capacity: 4, equipment: Array.from({ length: 21 }, (_, i) => `e${i}`) }, 'equipment'],
    ];
    for (const [body, field] of cases) {
      assert.deepEqual(failedFields(body, false), [field], `тело ${JSON.stringify(body).slice(0, 60)}`);
    }
  });

  it('лишнее поле (включая id) — ошибка с его именем', () => {
    assert.deepEqual(failedFields({ id: 7, name: 'A', capacity: 4, color: 'red' }, false), ['color', 'id']);
  });

  it('тело не объект (массив, null, число, строка) — ошибка (body)', () => {
    for (const body of [[], null, 42, 'room']) {
      assert.deepEqual(failedFields(body, false), ['(body)'], `тело ${JSON.stringify(body)}`);
    }
  });
});

describe('validateRoomInput: обновление (partial = true)', () => {
  it('все поля необязательны, equipment по умолчанию НЕ подставляется', () => {
    assert.deepEqual(validateRoomInput({}, true), {});
    assert.deepEqual(validateRoomInput({ capacity: 6 }, true), { capacity: 6 });
  });

  it('переданные поля проверяются так же строго', () => {
    assert.deepEqual(failedFields({ capacity: -5 }, true), ['capacity']);
    assert.deepEqual(failedFields({ name: ' ', id: 3 }, true), ['id', 'name']);
  });
});
