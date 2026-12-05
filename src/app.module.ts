import { Module } from '@nestjs/common';
import { RequestContext } from './request-context.ts';
import { RequestCounter } from './request-counter.ts';
import { WhoamiController } from './whoami.controller.ts';

@Module({
  controllers: [WhoamiController],
  providers: [RequestContext, RequestCounter],
})
export class AppModule {}
