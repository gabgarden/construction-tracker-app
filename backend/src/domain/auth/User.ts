import { DomainValidationError } from '../shared/DomainError.js';
import { RoleName } from './Role.js';

export interface CreateUserProps {
  id: string;
  companyId: string;
  name: string;
  email: string;
  passwordHash: string;
  role?: RoleName;
  asOfDate: Date;
}

export interface ReconstituteUserProps {
  id: string;
  companyId: string | null;
  name: string;
  email: string;
  passwordHash: string;
  role: RoleName;
  isActive: boolean;
  createdAt: Date;
}

export class User {
  private constructor(
    public readonly id: string,
    private _companyId: string | null,
    private _name: string,
    public readonly email: string,
    public readonly passwordHash: string,
    private _role: RoleName,
    private _isActive: boolean,
    public readonly createdAt: Date
  ) {}

  static create(props: CreateUserProps): User {
    if (!props.name || props.name.trim().length < 2) {
      throw new DomainValidationError('User name must have at least 2 characters.');
    }
    if (!props.email || !props.email.includes('@')) {
      throw new DomainValidationError('Valid email is required.');
    }
    if (!props.passwordHash) {
      throw new DomainValidationError('Password hash is required.');
    }
    return new User(
      props.id,
      props.companyId,
      props.name.trim(),
      props.email.trim().toLowerCase(),
      props.passwordHash,
      props.role ?? 'ADMIN',
      true,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteUserProps): User {
    return new User(
      props.id,
      props.companyId,
      props.name,
      props.email,
      props.passwordHash,
      props.role,
      props.isActive,
      props.createdAt
    );
  }

  get companyId(): string | null { return this._companyId; }
  get name(): string { return this._name; }
  get role(): RoleName { return this._role; }
  get isActive(): boolean { return this._isActive; }

  updateProfile(name: string, role: RoleName): void {
    if (!name || name.trim().length < 2) {
      throw new DomainValidationError('User name must have at least 2 characters.');
    }
    this._name = name.trim();
    this._role = role;
  }

  setActive(active: boolean): void {
    this._isActive = active;
  }

  assignCompany(companyId: string): void {
    this._companyId = companyId;
  }
}
