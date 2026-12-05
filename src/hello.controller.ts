import { Controller, Get, Param, Query } from '@nestjs/common';

function greet(name?: string) {
  return { message: `Привет, ${name?.trim() || 'гость'}!` };
}

@Controller('hello')
export class HelloController {
  @Get()
  hello(@Query('name') name?: string) {
    return greet(name);
  }

  @Get(':name')
  helloByPath(@Param('name') name: string) {
    return greet(name);
  }
}
