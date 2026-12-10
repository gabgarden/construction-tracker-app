import { DomainValidationError } from '../shared/DomainError.js';

export interface CreateTeamProps {
  id: string;
  companyId: string;
  name: string;
  memberIds?: string[];
  asOfDate: Date;
}

export interface ReconstituteTeamProps {
  id: string;
  companyId: string;
  name: string;
  memberIds: string[];
  createdAt: Date;
}

export class Team {
  private constructor(
    public readonly id: string,
    public readonly companyId: string,
    private _name: string,
    private _memberIds: string[],
    public readonly createdAt: Date
  ) {}

  static create(props: CreateTeamProps): Team {
    if (!props.name || props.name.trim().length < 2) {
      throw new DomainValidationError('Team name must have at least 2 characters.');
    }
    return new Team(
      props.id,
      props.companyId,
      props.name.trim(),
      Array.from(new Set(props.memberIds ?? [])),
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteTeamProps): Team {
    return new Team(
      props.id,
      props.companyId,
      props.name,
      [...props.memberIds],
      props.createdAt
    );
  }

  get name(): string { return this._name; }
  get memberIds(): readonly string[] { return [...this._memberIds]; }

  rename(name: string): void {
    if (!name || name.trim().length < 2) {
      throw new DomainValidationError('Team name must have at least 2 characters.');
    }
    this._name = name.trim();
  }

  setMembers(memberIds: string[]): void {
    this._memberIds = Array.from(new Set(memberIds));
  }
}
