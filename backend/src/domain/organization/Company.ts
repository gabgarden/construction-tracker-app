import { DomainValidationError } from '../shared/DomainError.js';

export interface CreateCompanyProps {
  id: string;
  name: string;
  cnpj?: string | null;
  asOfDate: Date;
}

export interface ReconstituteCompanyProps {
  id: string;
  name: string;
  cnpj: string | null;
  createdAt: Date;
}

export class Company {
  private constructor(
    public readonly id: string,
    private _name: string,
    private _cnpj: string | null,
    public readonly createdAt: Date
  ) {}

  static create(props: CreateCompanyProps): Company {
    if (!props.name || props.name.trim().length < 2) {
      throw new DomainValidationError('Company name must have at least 2 characters.');
    }
    return new Company(
      props.id,
      props.name.trim(),
      props.cnpj?.trim() || null,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteCompanyProps): Company {
    return new Company(props.id, props.name, props.cnpj, props.createdAt);
  }

  get name(): string { return this._name; }
  get cnpj(): string | null { return this._cnpj; }

  update(name: string, cnpj?: string | null): void {
    if (!name || name.trim().length < 2) {
      throw new DomainValidationError('Company name must have at least 2 characters.');
    }
    this._name = name.trim();
    this._cnpj = cnpj?.trim() || null;
  }
}
