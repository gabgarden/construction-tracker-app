import { RoleName } from '../../domain/auth/Role.js';
import { User } from '../../domain/auth/User.js';
import { Company } from '../../domain/organization/Company.js';
import { PasswordHasher } from '../../domain/ports/ExternalPorts.js';
import { CompanyRepository, UserRepository } from '../../domain/ports/Repositories.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';
import {
  DomainValidationError,
  ForbiddenError,
  UnauthorizedError,
} from '../../domain/shared/DomainError.js';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  companyName?: string;
}

export interface AuthUserOutput {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: RoleName;
}

export class RegisterUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly companies: CompanyRepository,
    private readonly hasher: PasswordHasher,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: RegisterInput): Promise<AuthUserOutput> {
    if (!input.password || input.password.length < 6) {
      throw new DomainValidationError('Password must have at least 6 characters.');
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(normalizedEmail);
    if (existing) {
      throw new DomainValidationError('An account with this email already exists.');
    }

    const now = this.clock.now();
    const company = Company.create({
      id: this.ids.nextId(),
      name: input.companyName?.trim() || `Construtora ${input.name.trim()}`,
      asOfDate: now,
    });
    await this.companies.save(company);

    const passwordHash = await this.hasher.hash(input.password);
    const user = User.create({
      id: this.ids.nextId(),
      companyId: company.id,
      name: input.name,
      email: normalizedEmail,
      passwordHash,
      role: 'ADMIN',
      asOfDate: now,
    });

    await this.users.save(user);
    return {
      id: user.id,
      companyId: company.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}

export interface LoginInput {
  email: string;
  password: string;
}

export class LoginUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly companies: CompanyRepository,
    private readonly hasher: PasswordHasher,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: LoginInput): Promise<AuthUserOutput> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.users.findByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password.');
    }
    if (!user.isActive) {
      throw new ForbiddenError('User account is deactivated.');
    }

    const valid = await this.hasher.verify(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    let companyId = user.companyId;
    if (!companyId) {
      const company = Company.create({
        id: this.ids.nextId(),
        name: `Construtora ${user.name}`,
        asOfDate: this.clock.now(),
      });
      await this.companies.save(company);
      user.assignCompany(company.id);
      await this.users.save(user);
      companyId = company.id;
    }

    return {
      id: user.id,
      companyId,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}
