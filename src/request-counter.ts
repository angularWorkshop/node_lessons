import { Injectable } from '@nestjs/common';

/** Обычный провайдер (синглтон): считает запросы за всё время жизни приложения. */
@Injectable()
export class RequestCounter {
  private count = 0;

  next(): number {
    return ++this.count;
  }
}
