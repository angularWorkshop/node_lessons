import { registerDecorator, type ValidationArguments, type ValidationOptions } from 'class-validator';

/** Поле-дата должно быть строго позже другого поля того же объекта. */
export function IsAfter(property: string, options?: ValidationOptions) {
  return (target: object, propertyName: string) => {
    registerDecorator({
      name: 'isAfter',
      target: target.constructor,
      propertyName,
      constraints: [property],
      options,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          const other = (args.object as Record<string, unknown>)[args.constraints[0]];
          return value instanceof Date && other instanceof Date && value.getTime() > other.getTime();
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} must be after ${args.constraints[0]}`;
        },
      },
    });
  };
}
