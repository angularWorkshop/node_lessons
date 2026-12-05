import type { FastifyPluginAsync } from 'fastify';
import { RoomStore } from '../rooms.ts';

export interface RoomsRoutesOptions {
  store: RoomStore;
}

/**
 * Плагин с маршрутами комнат. Пути — относительно префикса, с которым его зарегистрировали:
 *   app.register(roomsRoutes, { prefix: '/rooms', store })
 *
 * TODO: перенеси сюда все маршруты комнат из src/app.ts (вместе с notFound, assertNameFree
 * и IdempotencyStore):
 *  - '/rooms' → '/', '/rooms/:id' → '/:id';
 *  - хранилище — из opts.store, а не из замыкания buildApp;
 *  - Location: `${app.prefix}/${room.id}` — плагин не должен знать, где его смонтировали.
 */
const roomsRoutes: FastifyPluginAsync<RoomsRoutesOptions> = async (app, opts) => {
  void app;
  void opts;
};

export default roomsRoutes;
