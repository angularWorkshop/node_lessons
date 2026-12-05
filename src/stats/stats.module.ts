import { Module } from '@nestjs/common';

// TODO: модуль статистики: контроллер StatsController, а RoomsService — через imports: [RoomsModule].
// Не добавляй RoomsService в providers: получится второй экземпляр с пустым списком комнат.
@Module({})
export class StatsModule {}
