import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PasswordHasher } from '../../domain/ports/ExternalPorts.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';

export class BcryptPasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, 10);
  }

  async verify(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}

export class UuidGenerator implements IdGenerator {
  nextId(): string {
    return randomUUID();
  }
}
