import { Module } from '@nestjs/common';
import { DatabaseModule } from './db/database.module.ts';
import { RoomsModule } from './rooms/rooms.module.ts';

@Module({
  // DATA_DIR=./data npm run dev — база переживёт перезапуск; без него — в памяти.
  imports: [DatabaseModule.forRoot({ dataDir: process.env.DATA_DIR }), RoomsModule],
})
export class AppModule {}
