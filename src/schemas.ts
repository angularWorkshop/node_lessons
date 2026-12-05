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
 * id из пути. Всё в URL — строки, но Fastify приводит типы (coerceTypes): '2' → 2.
 * 'abc', '0', '-1', '1.5' не пройдут. ('01' Ajv приведёт к 1 — это допустимо.)
 */
export const roomIdParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: {
    id: { type: 'integer', minimum: 1, maximum: 2147483647 },
  },
} as const;

/**
 * Query GET /rooms — замена ручному parseListQuery из S2.
 * - additionalProperties: false → неизвестный параметр (опечатка ?minCapasity=) — 400;
 * - повтор скалярного параметра (?limit=1&limit=2) приходит массивом и не проходит type — 400;
 * - equipment — массив: одиночное ?equipment=tv приводится к ['tv'] (coerceTypes: 'array');
 * - default подставляет значения по умолчанию.
 */
export const listQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    minCapacity: { type: 'integer', minimum: 1, maximum: 1000 },
    maxCapacity: { type: 'integer', minimum: 1, maximum: 1000 },
    equipment: { type: 'array', maxItems: 20, items: { type: 'string', maxLength: 50, pattern: '\\S' } },
    q: { type: 'string', maxLength: 100 },
    sort: { type: 'string', enum: SORT_KEYS, default: 'id' },
    limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
    offset: { type: 'integer', minimum: 0, maximum: 1000000, default: 0 },
  },
} as const;

/**
 * Схемы ОТВЕТОВ. Fastify сериализует ответ через fast-json-stringify по схеме:
 * в JSON попадают только перечисленные свойства, всё остальное отбрасывается.
 * Это защита от утечек (passwordHash, служебные поля) и заодно ускорение сериализации.
 */
export const roomSchema = {
  type: 'object',
  required: ['id', 'name', 'capacity', 'equipment'],
  properties: {
    id: { type: 'integer' },
    name: { type: 'string' },
    capacity: { type: 'integer' },
    equipment: { type: 'array', items: { type: 'string' } },
  },
} as const;

export const roomPageSchema = {
  type: 'object',
  required: ['items', 'total', 'limit', 'offset'],
  properties: {
    items: { type: 'array', items: roomSchema },
    total: { type: 'integer' },
    limit: { type: 'integer' },
    offset: { type: 'integer' },
  },
} as const;

/** Публичный вид пользователя: без passwordHash. */
export const userSchema = {
  type: 'object',
  required: ['id', 'email', 'role'],
  properties: {
    id: { type: 'integer' },
    email: { type: 'string' },
    role: { type: 'string', enum: ['user', 'admin'] },
  },
} as const;

export const userListSchema = {
  type: 'object',
  required: ['items', 'total'],
  properties: {
    items: { type: 'array', items: userSchema },
    total: { type: 'integer' },
  },
} as const;
