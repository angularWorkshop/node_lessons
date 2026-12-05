# Роли: свой декоратор и RolesGuard

Аутентификация отвечает на вопрос «кто ты». Авторизация — «что тебе можно». Комнаты создаёт только админ, бронировать может любой вошедший. Правило хочется записать прямо над методом: `@Roles(['admin'])`. Для этого нужны **метаданные** и guard, который их читает.

## Что здесь важно понять

- `Reflector.createDecorator<Role[]>()` создаёт декоратор, который просто запоминает значение на методе или классе. Сам он ничего не проверяет.
- Проверяет **guard**: внедряет `Reflector` и читает метаданные текущего обработчика. `context.getHandler()` — метод, `context.getClass()` — контроллер.
- `reflector.getAllAndOverride(Roles, [handler, class])` берёт первое найденное: значение метода перекрывает значение класса. (`getAllAndMerge` объединил бы списки.)
- Нет ролей — маршрут открыт любому вошедшему. Роль не подходит — `ForbiddenException` (`403`).
- **401 и 403 — разные вещи:** `401` — «я не знаю, кто ты», `403` — «знаю, но нельзя». Поэтому порядок `@UseGuards(AuthGuard, RolesGuard)` важен: guards выполняются слева направо.

## Небольшой пример

```ts
export const RequireFeature = Reflector.createDecorator<string>();

@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const feature = this.reflector.get(RequireFeature, context.getHandler());
    return !feature || enabledFeatures.has(feature);
  }
}
```

Guard, вернувший `false`, Nest превращает в `403 Forbidden resource`.

## Почему это полезно

В S6 проверка роли жила внутри обработчика: `if (user.role !== 'admin') return reply.code(403)`. Её легко забыть в одном из двадцати мест. Здесь правило — декларация над методом: читается при ревью, проверяется одним классом, тестируется один раз. Декоратор + guard — главный способ расширять Nest: так же устроены `@Public()`, ограничения по тарифу, feature flags. Сам guard не знает ни про комнаты, ни про брони, поэтому его можно перенести в другой проект без изменений.

## Практика

Логин и `AuthGuard` готовы (решение прошлого упражнения). Контроллеры `/rooms` и `/admin` уже размечены `@Roles`. Сделай декоратор настоящим и напиши `RolesGuard`.

## Что должно быть

- [ ] `Roles = Reflector.createDecorator<Role[]>()`
- [ ] `RolesGuard` внедряет `Reflector` и читает роли через `getAllAndOverride` (метод, потом класс)
- [ ] без ролей — пропускает, роль не в списке — `ForbiddenException`

## Правила поведения

- [ ] `@Roles(['admin'])` на `create` читается через `Reflector`
- [ ] `GET /rooms` пользователю → `200`
- [ ] `POST /rooms` пользователю → `403`, админу → `201`
- [ ] `POST /rooms` без токена → `401`
- [ ] `/admin/stats` (роль на классе): админу `200`, пользователю `403`
- [ ] `/admin/ping` (роль на методе перекрывает класс): пользователю `200`

Тест запускается автоматически после загрузки StackBlitz. Если терминал зелёный и все проверки прошли, упражнение можно отмечать как выполненное.

---

## Как запустить

```bash
npm test        # тесты; запускаются сами после загрузки StackBlitz
npm run dev     # живой сервер на :3000 для превью и curl
npm run typecheck
```

Файлы, которые нужно править:

- `src/auth/roles.decorator.ts`
- `src/auth/roles.guard.ts`

Тесты лежат в `test/` — их можно читать, но не меняй: после `npm test` в `.edutec-result.json` записывается результат проверки для платформы.

Тема 41 «Guards и JWT», упражнение 2. Ветки: `lesson-topic-41-exercise-02-roles-guard` (старт), `answer-topic-41-exercise-02-roles-guard` (решение).
