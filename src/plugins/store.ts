import fp from 'fastify-plugin';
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
 * Обычный плагин инкапсулирован: его декораторы видны только ему и его детям.
 * fastify-plugin (fp) снимает инкапсуляцию — декораторы попадают в того, КТО зарегистрировал
 * плагин (здесь — в корень), и становятся видны всем плагинам, зарегистрированным после.
 * name нужен, чтобы другие плагины могли сослаться на этот в dependencies и чтобы работал hasPlugin.
 */
const storePlugin = fp<StorePluginOptions>(
  async (app, opts) => {
    app.decorate('rooms', opts.rooms ?? new RoomStore());
    app.decorate('users', opts.users ?? new UserStore());
  },
  { name: 'store', fastify: '5.x' },
);

export default storePlugin;
