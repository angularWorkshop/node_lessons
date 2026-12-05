export type Role = 'user' | 'admin';

/**
 * Пользователь, как он хранится. passwordHash — внутреннее поле: наружу его отдавать нельзя
 * (как хешировать пароли — тема 27, пока здесь просто строка).
 */
export interface User {
  id: number;
  email: string;
  role: Role;
  passwordHash: string;
}

export type UserInput = Omit<User, 'id'>;

/** Хранилище пользователей в памяти. В S4–S5 его место займёт таблица users. */
export class UserStore {
  private users = new Map<number, User>();
  private nextId = 1;

  list(): User[] {
    return [...this.users.values()].sort((a, b) => a.id - b.id);
  }

  get(id: number): User | undefined {
    return this.users.get(id);
  }

  create(input: UserInput): User {
    const user: User = { id: this.nextId++, ...input };
    this.users.set(user.id, user);
    return user;
  }
}
