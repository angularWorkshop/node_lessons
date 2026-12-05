import { SORT_KEYS } from './query.ts';

/**
 * JSON Schema комнаты. Fastify компилирует схемы (Ajv) при старте и проверяет тело
 * ДО обработчика: в обработчик попадает только то, что прошло проверку.
 * Правила те же, что были в validateRoomInput из S2.
 */
const roomProperties = {
  // pattern '\S' — хотя бы один непробельный символ: не пройдут ни '', ни строка из пробелов.
  name: { type: 'string', maxLength: 100, pattern: '\\S' },
  capacity: { type: 'integer', minimum: 1, maximum: 1000 },
  equipment: {
    type: 'array',
    maxItems: 20,
    items: { type: 'string', maxLength: 50, pattern: '\\S' },
  },
} as const;

/** POST и PUT: name и capacity обязательны, equipment по умолчанию [] (useDefaults в Ajv Fastify). */
export const roomBodySchema = {
  type: 'object',
  required: ['name', 'capacity'],
  additionalProperties: false,
  properties: {
    ...roomProperties,
    equipment: { ...roomProperties.equipment, default: [] },
  },
} as const;

/** PATCH: всё необязательно и без значений по умолчанию — меняем только то, что прислали. */
export const roomPatchSchema = {
  type: 'object',
  additionalProperties: false,
  properties: roomProperties,
} as const;

/**
 * TODO: id из пути. Всё в URL — строки, но Fastify приводит типы (coerceTypes): '2' → 2.
 * Нужно: объект, id обязателен, целое 1..2147483647. Тогда 'abc', '0', '-1', '1.5' дадут 400.
 */
export const roomIdParamsSchema = {
  type: 'object',
} as const;

/**
 * TODO: query GET /rooms — замена ручному parseListQuery из S2. Правила те же:
 * minCapacity/maxCapacity — целые 1..1000; equipment — массив до 20 непустых строк до 50 символов;
 * q — строка до 100; sort — один из SORT_KEYS, по умолчанию 'id';
 * limit — целое 1..100, по умолчанию 20; offset — целое 0..1000000, по умолчанию 0;
 * неизвестный параметр — ошибка (additionalProperties: false).
 */
export const listQuerySchema = {
  type: 'object',
} as const;
