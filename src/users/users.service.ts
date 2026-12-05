import { ConflictException, Inject, Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../auth/password.ts';
import { DB, pgCode, type Db } from '../db/db.ts';
import { users } from '../db/schema.ts';
import { APP_OPTIONS, type AppOptions } from '../options.ts';

const publicUser = { id: users.id, email: users.email, role: users.role };

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(APP_OPTIONS) private readonly options: AppOptions,
  ) {}

  /** Админ из настроек: создаётся при старте, если его ещё нет. */
  async onApplicationBootstrap(): Promise<void> {
    const admin = this.options.admin;
    if (!admin) return;
    await this.db
      .insert(users)
      .values({ email: admin.email.toLowerCase(), passwordHash: await hashPassword(admin.password), role: 'admin' })
      .onConflictDoNothing({ target: users.email });
  }

  async create(email: string, password: string) {
    try {
      const [user] = await this.db
        .insert(users)
        .values({ email: email.toLowerCase(), passwordHash: await hashPassword(password) })
        .returning(publicUser);
      return user!;
    } catch (err) {
      if (pgCode(err) === '23505') throw new ConflictException('Пользователь с таким email уже есть');
      throw err;
    }
  }

  async findByEmail(email: string) {
    const [user] = await this.db.select().from(users).where(eq(users.email, email.toLowerCase()));
    return user;
  }

  async findPublic(id: number) {
    const [user] = await this.db.select(publicUser).from(users).where(eq(users.id, id));
    return user;
  }
}
