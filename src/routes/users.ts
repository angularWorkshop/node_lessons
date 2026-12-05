import type { FastifyPluginAsync } from 'fastify';
import { UserStore } from '../users.ts';

export interface UsersRoutesOptions {
  users: UserStore;
}

/**
 * Плагин с маршрутами пользователей: app.register(usersRoutes, { prefix: '/users', users }).
 * TODO: перенеси сюда GET /users и GET /users/:id из src/app.ts (пути '/' и '/:id', хранилище — opts.users).
 */
const usersRoutes: FastifyPluginAsync<UsersRoutesOptions> = async (app, opts) => {
  void app;
  void opts;
};

export default usersRoutes;
