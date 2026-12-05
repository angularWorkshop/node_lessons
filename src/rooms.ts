import { asc, count, eq, gte } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import Type, { type Static } from 'typebox';
import type { Db } from './db.ts';
import { AppError, ErrorRef, notFound } from './errors.ts';
import { rooms } from './schema.ts';

export const Room = Type.Object({
  id: Type.Integer(),
  name: Type.String(),
  capacity: Type.Integer(),
});
export const RoomInput = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 100 }),
    capacity: Type.Integer({ minimum: 1, maximum: 500 }),
  },
  { additionalProperties: false },
);
export const RoomPatch = Type.Partial(RoomInput, { additionalProperties: false, minProperties: 1 });
export const IdParams = Type.Object({ id: Type.Integer({ minimum: 1 }) });
export const ListQuery = Type.Object(
  {
    minCapacity: Type.Optional(Type.Integer({ minimum: 1 })),
    limit: Type.Optional(Type.Integer({ minimum: 1, maximum: 100, default: 20 })),
    offset: Type.Optional(Type.Integer({ minimum: 0, default: 0 })),
  },
  { additionalProperties: false },
);
export const RoomList = Type.Object({
  items: Type.Array(Room),
  total: Type.Integer(),
  limit: Type.Integer(),
  offset: Type.Integer(),
});

type RoomInput = Static<typeof RoomInput>;

/** Код ошибки Postgres: Drizzle заворачивает ошибку драйвера в cause. */
export function pgCode(err: unknown): string | undefined {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code ?? e?.cause?.code;
}

const nameTaken = (name: string) => new AppError(409, 'CONFLICT', `Room with name "${name}" already exists`);

/** CRUD комнат. Схемы TypeBox — это обычный JSON Schema: Fastify валидирует по ним вход и сериализует ответ. */
export async function roomsRoutes(app: FastifyInstance, { db }: { db: Db }): Promise<void> {
  app.get<{ Querystring: Static<typeof ListQuery> }>(
    '/rooms',
    {
      schema: {
        tags: ['rooms'],
        summary: 'Список комнат с фильтром и пагинацией',
        querystring: ListQuery,
        response: { 200: RoomList, 400: ErrorRef },
      },
    },
    async (request) => {
      const { minCapacity, limit = 20, offset = 0 } = request.query;
      const where = minCapacity === undefined ? undefined : gte(rooms.capacity, minCapacity);
      const items = await db.select().from(rooms).where(where).orderBy(asc(rooms.id)).limit(limit).offset(offset);
      const [{ total }] = await db.select({ total: count() }).from(rooms).where(where);
      return { items, total, limit, offset };
    },
  );

  app.get<{ Params: Static<typeof IdParams> }>(
    '/rooms/:id',
    {
      schema: {
        tags: ['rooms'],
        summary: 'Комната по id',
        params: IdParams,
        response: { 200: Room, 400: ErrorRef, 404: ErrorRef },
      },
    },
    async (request) => {
      const [room] = await db.select().from(rooms).where(eq(rooms.id, request.params.id));
      if (!room) throw notFound('Room', request.params.id);
      return room;
    },
  );

  app.post<{ Body: RoomInput }>(
    '/rooms',
    {
      schema: {
        tags: ['rooms'],
        summary: 'Создать комнату',
        body: RoomInput,
        response: { 201: Room, 400: ErrorRef, 409: ErrorRef },
      },
    },
    async (request, reply) => {
      try {
        const [room] = await db.insert(rooms).values(request.body).returning();
        return reply.code(201).header('location', `/rooms/${room.id}`).send(room);
      } catch (err) {
        if (pgCode(err) === '23505') throw nameTaken(request.body.name);
        throw err;
      }
    },
  );

  app.patch<{ Params: Static<typeof IdParams>; Body: Partial<RoomInput> }>(
    '/rooms/:id',
    {
      schema: {
        tags: ['rooms'],
        summary: 'Изменить комнату частично',
        params: IdParams,
        body: RoomPatch,
        response: { 200: Room, 400: ErrorRef, 404: ErrorRef, 409: ErrorRef },
      },
    },
    async (request) => {
      try {
        const [room] = await db.update(rooms).set(request.body).where(eq(rooms.id, request.params.id)).returning();
        if (!room) throw notFound('Room', request.params.id);
        return room;
      } catch (err) {
        if (pgCode(err) === '23505') throw nameTaken(request.body.name ?? '');
        throw err;
      }
    },
  );

  app.delete<{ Params: Static<typeof IdParams> }>(
    '/rooms/:id',
    {
      schema: {
        tags: ['rooms'],
        summary: 'Удалить комнату вместе с её бронями',
        params: IdParams,
        response: { 204: Type.Null({ description: 'Комната удалена' }), 400: ErrorRef, 404: ErrorRef },
      },
    },
    async (request, reply) => {
      const deleted = await db.delete(rooms).where(eq(rooms.id, request.params.id)).returning({ id: rooms.id });
      if (!deleted.length) throw notFound('Room', request.params.id);
      return reply.code(204).send();
    },
  );
}
