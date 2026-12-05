import type { FastifyPluginAsync } from 'fastify';
import { HttpError } from '../errors.ts';
import { roomIdParamsSchema, userListSchema, userSchema } from '../schemas.ts';

/** Плагин с маршрутами пользователей: app.register(usersRoutes, { prefix: '/users' }). Хранилище — app.users. */
const usersRoutes: FastifyPluginAsync = async (app) => {
  if (!app.hasDecorator('users')) {
    throw new Error('usersRoutes: нет app.users — зарегистрируй плагин store раньше маршрутов');
  }
  const users = app.users;

  // Хук внутри плагина действует только на его маршруты (и на его 404/ошибки): личные данные
  // не кэшируются ни браузером, ни прокси. Ответы /rooms этот заголовок не получают.
  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'no-store');
  });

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
