import { DomainValidationError } from '../shared/DomainError.js';
import { Money } from '../shared/Money.js';
import { ItemKind, UnitOfMeasure } from './UnitOfMeasure.js';

export interface CreateCatalogProductProps {
  id: string;
  ownerId: string;
  name: string;
  kind: ItemKind;
  purchaseUnit: UnitOfMeasure;
  unitPrice: Money;
  coveragePerUnit?: number | null;
  applicationUnit?: UnitOfMeasure | null;
  sourceReference?: string | null;
  asOfDate: Date;
}

export interface ReconstituteCatalogProductProps {
  id: string;
  ownerId: string;
  name: string;
  kind: ItemKind;
  purchaseUnit: UnitOfMeasure;
  unitPrice: Money;
  coveragePerUnit: number | null;
  applicationUnit: UnitOfMeasure | null;
  sourceReference: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Aggregate Root representing a material or labor service in the user's catalog.
 */
export class CatalogProduct {
  private constructor(
    public readonly id: string,
    public readonly ownerId: string,
    private _name: string,
    private _kind: ItemKind,
    private _purchaseUnit: UnitOfMeasure,
    private _unitPrice: Money,
    private _coveragePerUnit: number | null,
    private _applicationUnit: UnitOfMeasure | null,
    private _sourceReference: string | null,
    private _version: number,
    public readonly createdAt: Date,
    private _updatedAt: Date
  ) {}

  static create(props: CreateCatalogProductProps): CatalogProduct {
    CatalogProduct.validateName(props.name);
    CatalogProduct.validateCoverage(props.coveragePerUnit ?? null, props.applicationUnit ?? null);

    return new CatalogProduct(
      props.id,
      props.ownerId,
      props.name.trim(),
      props.kind,
      props.purchaseUnit,
      props.unitPrice,
      props.coveragePerUnit ?? null,
      props.applicationUnit ?? null,
      props.sourceReference?.trim() || null,
      1,
      props.asOfDate,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteCatalogProductProps): CatalogProduct {
    return new CatalogProduct(
      props.id,
      props.ownerId,
      props.name,
      props.kind,
      props.purchaseUnit,
      props.unitPrice,
      props.coveragePerUnit,
      props.applicationUnit,
      props.sourceReference,
      props.version,
      props.createdAt,
      props.updatedAt
    );
  }

  get name(): string { return this._name; }
  get kind(): ItemKind { return this._kind; }
  get purchaseUnit(): UnitOfMeasure { return this._purchaseUnit; }
  get unitPrice(): Money { return this._unitPrice; }
  get coveragePerUnit(): number | null { return this._coveragePerUnit; }
  get applicationUnit(): UnitOfMeasure | null { return this._applicationUnit; }
  get sourceReference(): string | null { return this._sourceReference; }
  get version(): number { return this._version; }
  get updatedAt(): Date { return this._updatedAt; }

  updatePrice(newPrice: Money, asOfDate: Date): void {
    this._unitPrice = newPrice;
    this._updatedAt = asOfDate;
  }

  updateDetails(
    params: {
      name: string;
      kind: ItemKind;
      purchaseUnit: UnitOfMeasure;
      unitPrice: Money;
      coveragePerUnit?: number | null;
      applicationUnit?: UnitOfMeasure | null;
      sourceReference?: string | null;
    },
    asOfDate: Date
  ): void {
    CatalogProduct.validateName(params.name);
    const cov = params.coveragePerUnit ?? null;
    const appUnit = params.applicationUnit ?? null;
    CatalogProduct.validateCoverage(cov, appUnit);

    this._name = params.name.trim();
    this._kind = params.kind;
    this._purchaseUnit = params.purchaseUnit;
    this._unitPrice = params.unitPrice;
    this._coveragePerUnit = cov;
    this._applicationUnit = appUnit;
    this._sourceReference = params.sourceReference?.trim() || null;
    this._updatedAt = asOfDate;
  }

  private static validateName(name: string): void {
    if (!name || name.trim().length < 2) {
      throw new DomainValidationError('Product name must have at least 2 characters.');
    }
  }

  private static validateCoverage(
    coveragePerUnit: number | null,
    applicationUnit: UnitOfMeasure | null
  ): void {
    if (coveragePerUnit !== null && (!Number.isFinite(coveragePerUnit) || coveragePerUnit <= 0)) {
      throw new DomainValidationError('Coverage per unit must be greater than zero.');
    }
    if (coveragePerUnit !== null && applicationUnit === null) {
      throw new DomainValidationError('Application unit is required when coverage per unit is specified.');
    }
  }
}
