import { Module } from '@nestjs/common';

// TODO: модуль комнат — сюда переезжают RoomsController и RoomsService из AppModule.
// Не забудь exports: [RoomsService] — иначе другие модули не смогут его внедрить.
@Module({})
export class RoomsModule {}
