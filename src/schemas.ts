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
