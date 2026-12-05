/**
 * JSON Schema комнаты. Fastify компилирует схемы (Ajv) при старте и проверяет тело
 * ДО обработчика: в обработчик попадает только то, что прошло проверку.
 * Правила те же, что были в validateRoomInput из S2:
 *  - name: строка до 100 символов, хотя бы один непробельный символ (pattern '\S');
 *  - capacity: целое 1..1000;
 *  - equipment: массив до 20 строк, каждая до 50 символов и не из одних пробелов;
 *  - лишние поля запрещены (additionalProperties: false).
 */

// TODO: POST и PUT — name и capacity обязательны (required), equipment по умолчанию [] (default).
export const roomBodySchema = {
  type: 'object',
} as const;

// TODO: PATCH — те же поля, всё необязательно и без default.
export const roomPatchSchema = {
  type: 'object',
} as const;
