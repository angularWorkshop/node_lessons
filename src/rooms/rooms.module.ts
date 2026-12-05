import { Module } from '@nestjs/common';
import { ConfigModule } from '../config.ts';
import { databaseProviders } from '../db/database.providers.ts';
import { PgRoomsRepository, ROOMS_REPOSITORY } from './pg-rooms.repository.ts';
import { RoomsController } from './rooms.controller.ts';

@Module({
  imports: [ConfigModule],
  controllers: [RoomsController],
  providers: [...databaseProviders, { provide: ROOMS_REPOSITORY, useClass: PgRoomsRepository }],
})
export class RoomsModule {}
