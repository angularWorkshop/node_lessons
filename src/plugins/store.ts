import type { FastifyPluginAsync } from 'fastify';
import { RoomStore } from '../rooms.ts';
import { UserStore } from '../users.ts';

// Расширяем тип FastifyInstance: после регистрации плагина у app есть rooms и users.
declare module 'fastify' {
  interface FastifyInstance {
    rooms: RoomStore;
    users: UserStore;
  }
}

export interface StorePluginOptions {
  rooms?: RoomStore;
  users?: UserStore;
}

/**
 * Хранилища приложения как декораторы: app.rooms, app.users.
 *
 * TODO:
 *  - app.decorate('rooms', opts.rooms ?? new RoomStore()) и то же для users;
 *  - оберни функцию в fp(…) из 'fastify-plugin' с { name: 'store', fastify: '5.x' }:
 *    без fp декораторы останутся внутри этого плагина и маршруты их не увидят.
 */
const storePlugin: FastifyPluginAsync<StorePluginOptions> = async (app, opts) => {
  void app;
  void opts;
  void RoomStore;
  void UserStore;
};

export default storePlugin;
