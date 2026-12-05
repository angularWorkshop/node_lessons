import { Module } from '@nestjs/common';
import { BookingsModule } from './bookings/bookings.module.ts';
import { DatabaseModule } from './db/database.module.ts';

@Module({
  imports: [DatabaseModule.forRoot({ dataDir: process.env.DATA_DIR }), BookingsModule],
})
export class AppModule {}
