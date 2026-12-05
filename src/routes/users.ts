import type { FastifyPluginAsync } from 'fastify';
import { HttpError } from '../errors.ts';
import { roomIdParamsSchema, userListSchema, userSchema } from '../schemas.ts';
import { UserStore } from '../users.ts';

export interface UsersRoutesOptions {
  // TODO: опция больше не нужна — хранилище придёт из декоратора app.users (плагин store).
  users?: UserStore;
}

/** Плагин с маршрутами пользователей: app.register(usersRoutes, { prefix: '/users', users }). */
const usersRoutes: FastifyPluginAsync<UsersRoutesOptions> = async (app, opts) => {
  // TODO: const users = app.users (с той же проверкой hasDecorator).
  const users = opts.users!;

  // Схема ответа отрезает passwordHash: обработчик возвращает объект из хранилища как есть.
  app.get('/', { schema: { response: { 200: userListSchema } } }, async () => {
    const items = users.list();
    return { items, total: items.length };
  });

  app.get<{ Params: { id: number } }>(
    '/:id',
    { schema: { params: roomIdParamsSchema, response: { 200: userSchema } } },
    async (request) => {
      const user = users.get(request.params.id);
      if (!user) throw new HttpError(404, 'NOT_FOUND', `User ${request.params.id} not found`);
      return user;
    },
  );
};

export default usersRoutes;
