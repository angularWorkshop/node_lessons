import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';

/** Учебные параметры scrypt, как DEV_PARAMS в S6: хэш считается за миллисекунды (в проде N = 2^17). */
const SCRYPT = { N: 2 ** 10, r: 8, p: 1 };

function scryptAsync(password: string, salt: Buffer, { N, r, p }: typeof SCRYPT): Promise<Buffer> {
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r };
  return new Promise((resolve, reject) => scrypt(password, salt, 32, options, (err, key) => (err ? reject(err) : resolve(key))));
}

export type Role = 'admin' | 'user';

export interface User {
  id: number;
  email: string;
  role: Role;
  passwordHash: string; // scrypt:N:r:p:соль-hex:хэш-hex — формат S6 (тема 27)
}

/** Пользователи в памяти. Пароли хешируются scrypt при старте модуля. */
export const SEED_USERS = [
  { id: 1, email: 'admin@example.com', role: 'admin' as Role, password: 'admin-pass' },
  { id: 2, email: 'anna@example.com', role: 'user' as Role, password: 'anna-pass' },
  { id: 3, email: 'boris@example.com', role: 'user' as Role, password: 'boris-pass' },
];

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, SCRYPT);
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('hex'), hash.toString('hex')].join(':');
}

@Injectable()
export class UsersService implements OnModuleInit {
  private users: User[] = [];

  async onModuleInit(): Promise<void> {
    this.users = await Promise.all(
      SEED_USERS.map(async ({ password, ...u }) => ({ ...u, passwordHash: await hashPassword(password) })),
    );
  }

  findByEmail(email: string): User | undefined {
    return this.users.find((u) => u.email === email);
  }

  findById(id: number): User | undefined {
    return this.users.find((u) => u.id === id);
  }

  async verifyPassword(user: User, password: string): Promise<boolean> {
    const [, N, r, p, salt, hash] = user.passwordHash.split(':');
    const actual = await scryptAsync(password, Buffer.from(salt, 'hex'), { N: Number(N), r: Number(r), p: Number(p) });
    return timingSafeEqual(actual, Buffer.from(hash, 'hex'));
  }
}
