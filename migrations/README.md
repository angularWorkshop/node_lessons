# Миграции

Сюда — SQL-миграции: `001_users.sql`, `002_rooms.sql`, `003_bookings.sql`… Применяются по алфавиту при старте приложения, учёт — в таблице `schema_migrations` (раннер из S5, topic-22) или через `drizzle-orm/pglite/migrator` (S5, topic-26).

Пересечения броней: расширение `btree_gist` и ограничение `EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&)`. В PGlite расширение подключается при создании клиента:

```ts
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const client = new PGlite({ dataDir, extensions: { btree_gist } });
// а в миграции: CREATE EXTENSION IF NOT EXISTS btree_gist;
```
