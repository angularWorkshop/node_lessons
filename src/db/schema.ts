import { integer, pgTable, serial, text } from 'drizzle-orm/pg-core';

// Схема Drizzle повторяет migrations/*.sql — как в S5.T6.
export const rooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  capacity: integer('capacity').notNull(),
});
