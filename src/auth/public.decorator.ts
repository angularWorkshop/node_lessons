export const IS_PUBLIC_KEY = 'isPublic';

// TODO: декоратор, который помечает маршрут как открытый:
//   export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);   (SetMetadata — из '@nestjs/common')
// Сейчас заглушка: вешается, но ничего не запоминает.
export const Public = (): ClassDecorator & MethodDecorator => () => {};
