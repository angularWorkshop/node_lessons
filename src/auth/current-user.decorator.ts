import { createParamDecorator } from '@nestjs/common';

// TODO: параметр-декоратор, который достаёт request.user:
//   (_data, context) => context.switchToHttp().getRequest().user
export const CurrentUser = createParamDecorator(() => undefined);
