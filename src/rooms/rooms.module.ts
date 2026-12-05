import { Module } from '@nestjs/common';
import { RoomsController } from './rooms.controller.ts';

@Module({
  // TODO: imports: [ConfigModule] — отсюда придёт APP_CONFIG для фабрики
  controllers: [RoomsController],
  providers: [
    // TODO: ...databaseProviders
    // TODO: { provide: ROOMS_REPOSITORY, useClass: PgRoomsRepository }
  ],
})
export class RoomsModule {}
