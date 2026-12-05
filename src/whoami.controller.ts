import { Controller, Get } from '@nestjs/common';
import { RequestContext } from './request-context.ts';
import { RequestCounter } from './request-counter.ts';

@Controller('whoami')
export class WhoamiController {
  constructor(
    private readonly context: RequestContext,
    private readonly counter: RequestCounter,
  ) {}

  @Get()
  whoami() {
    return { requestId: this.context.requestId, instanceId: this.context.instanceId, count: this.counter.next() };
  }
}
