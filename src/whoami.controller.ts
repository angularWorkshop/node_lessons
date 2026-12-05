import { Controller } from '@nestjs/common';

// TODO: GET /whoami → { requestId, instanceId, count }
//   requestId и instanceId — из RequestContext, count — counter.next() из RequestCounter.
//   Оба внедри через конструктор.
@Controller('whoami')
export class WhoamiController {}
