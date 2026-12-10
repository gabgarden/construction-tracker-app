import { DomainValidationError } from '../shared/DomainError.js';

export interface CreatePhaseCategoryProps {
  id: string;
  ownerId: string;
  name: string;
  displayOrder: number;
  isDefault?: boolean;
  asOfDate: Date;
}

export interface ReconstitutePhaseCategoryProps {
  id: string;
  ownerId: string;
  name: string;
  displayOrder: number;
  isDefault: boolean;
  createdAt: Date;
}

export class PhaseCategory {
  private constructor(
    public readonly id: string,
    public readonly ownerId: string,
    private _name: string,
    private _displayOrder: number,
    public readonly isDefault: boolean,
    public readonly createdAt: Date
  ) {}

  static create(props: CreatePhaseCategoryProps): PhaseCategory {
    if (!props.name || props.name.trim().length < 2) {
      throw new DomainValidationError('Phase category name must have at least 2 characters.');
    }
    if (!Number.isInteger(props.displayOrder) || props.displayOrder < 0) {
      throw new DomainValidationError('Display order must be a non-negative integer.');
    }
    return new PhaseCategory(
      props.id,
      props.ownerId,
      props.name.trim(),
      props.displayOrder,
      props.isDefault ?? false,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstitutePhaseCategoryProps): PhaseCategory {
    return new PhaseCategory(
      props.id,
      props.ownerId,
      props.name,
      props.displayOrder,
      props.isDefault,
      props.createdAt
    );
  }

  get name(): string { return this._name; }
  get displayOrder(): number { return this._displayOrder; }

  rename(newName: string): void {
    if (!newName || newName.trim().length < 2) {
      throw new DomainValidationError('Phase category name must have at least 2 characters.');
    }
    this._name = newName.trim();
  }
}
