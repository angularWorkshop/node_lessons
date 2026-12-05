import { Controller } from '@nestjs/common';

// TODO: GET /stats → { rooms: <сколько комнат>, totalCapacity: <сумма capacity>, largest: <имя самой большой> | null }
// Комнаты бери из RoomsService (внедри через конструктор).
@Controller('stats')
export class StatsController {}
