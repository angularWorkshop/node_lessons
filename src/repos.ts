import type { AppDeps } from './app.ts';
import { BookingsRepository } from './bookings.repository.ts';
import type { Db } from './db.ts';
import { RoomsRepository } from './rooms.repository.ts';

/** Настоящие репозитории поверх одной базы — для server.ts и тестов с PGlite. */
export function createRepos(db: Db): AppDeps {
  return {
    roomsRepo: new RoomsRepository(db),
    bookingsRepo: new BookingsRepository(db),
  };
}
