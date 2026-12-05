import type { ValidationOptions } from 'class-validator';

/**
 * Поле-дата должно быть строго позже другого поля того же объекта: @IsAfter('startsAt').
 *
 * TODO: верни декоратор свойства, который вызывает registerDecorator из 'class-validator':
 *   registerDecorator({
 *     name: 'isAfter', target: target.constructor, propertyName,
 *     constraints: [property], options,
 *     validator: {
 *       validate(value, args)   — value и args.object[args.constraints[0]] оба Date, value позже
 *       defaultMessage(args)    — `${args.property} must be after ${args.constraints[0]}`
 *     },
 *   });
 */
export function IsAfter(property: string, options?: ValidationOptions) {
  return (_target: object, _propertyName: string) => {
    void property;
    void options;
  };
}
