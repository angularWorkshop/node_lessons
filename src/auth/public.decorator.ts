import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Маршрут без токена: глобальный AuthGuard его пропускает. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
