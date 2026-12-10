import { CatalogProduct } from '../../domain/catalog/CatalogProduct.js';
import { ItemKind, UnitOfMeasure } from '../../domain/catalog/UnitOfMeasure.js';
import { ProductPriceLookupPort } from '../../domain/ports/ExternalPorts.js';
import { CatalogRepository } from '../../domain/ports/Repositories.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';
import { ConcurrencyException, NotFoundError } from '../../domain/shared/DomainError.js';
import { Money } from '../../domain/shared/Money.js';

export interface CatalogProductDTO {
  id: string;
  name: string;
  kind: ItemKind;
  purchaseUnit: UnitOfMeasure;
  unitPrice: number;
  coveragePerUnit: number | null;
  applicationUnit: UnitOfMeasure | null;
  sourceReference: string | null;
  version: number;
}

function toDTO(p: CatalogProduct): CatalogProductDTO {
  return {
    id: p.id,
    name: p.name,
    kind: p.kind,
    purchaseUnit: p.purchaseUnit,
    unitPrice: p.unitPrice.toDecimal(),
    coveragePerUnit: p.coveragePerUnit,
    applicationUnit: p.applicationUnit,
    sourceReference: p.sourceReference,
    version: p.version,
  };
}

export interface CreateCatalogProductInput {
  ownerId: string;
  name: string;
  kind: ItemKind;
  purchaseUnit: UnitOfMeasure;
  unitPrice: number;
  coveragePerUnit?: number | null;
  applicationUnit?: UnitOfMeasure | null;
  sourceReference?: string | null;
}

export class CreateCatalogProductUseCase {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: CreateCatalogProductInput): Promise<CatalogProductDTO> {
    const product = CatalogProduct.create({
      id: this.ids.nextId(),
      ownerId: input.ownerId,
      name: input.name,
      kind: input.kind,
      purchaseUnit: input.purchaseUnit,
      unitPrice: Money.fromDecimal(input.unitPrice),
      coveragePerUnit: input.coveragePerUnit ?? null,
      applicationUnit: input.applicationUnit ?? null,
      sourceReference: input.sourceReference ?? null,
      asOfDate: this.clock.now(),
    });

    await this.catalog.save(product);
    return toDTO(product);
  }
}

export interface UpdateCatalogProductInput extends CreateCatalogProductInput {
  id: string;
  expectedVersion: number;
}

export class UpdateCatalogProductUseCase {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly clock: Clock
  ) {}

  async execute(input: UpdateCatalogProductInput): Promise<CatalogProductDTO> {
    const product = await this.catalog.findById(input.id, input.ownerId);
    if (!product) {
      throw new NotFoundError('CatalogProduct', input.id);
    }

    // Moment 1 OCC Check (Fail-Fast in Application)
    if (product.version !== input.expectedVersion) {
      throw new ConcurrencyException('CatalogProduct', input.id);
    }

    product.updateDetails(
      {
        name: input.name,
        kind: input.kind,
        purchaseUnit: input.purchaseUnit,
        unitPrice: Money.fromDecimal(input.unitPrice),
        coveragePerUnit: input.coveragePerUnit ?? null,
        applicationUnit: input.applicationUnit ?? null,
        sourceReference: input.sourceReference ?? null,
      },
      this.clock.now()
    );

    await this.catalog.save(product, input.expectedVersion);
    const updated = await this.catalog.findById(input.id, input.ownerId);
    return toDTO(updated ?? product);
  }
}

export class ListCatalogProductsUseCase {
  constructor(private readonly catalog: CatalogRepository) {}

  async execute(ownerId: string, search?: string): Promise<CatalogProductDTO[]> {
    const list = await this.catalog.findByOwner(ownerId, search);
    return list.map(toDTO);
  }
}

export interface PriceEstimateDTO {
  title: string;
  estimatedPrice: number;
  minPrice: number;
  maxPrice: number;
  suggestedUnit: UnitOfMeasure;
  suggestedKind: ItemKind;
  sourceName: string;
  sourceUrl: string | null;
}

export class LookupProductPriceEstimateUseCase {
  constructor(private readonly lookupPort: ProductPriceLookupPort) {}

  async execute(query: string): Promise<PriceEstimateDTO[]> {
    if (!query || query.trim().length < 2) {
      return [];
    }
    const results = await this.lookupPort.searchEstimates(query.trim());
    return results.map((r) => ({
      title: r.title,
      estimatedPrice: r.estimatedPrice.toDecimal(),
      minPrice: r.minPrice.toDecimal(),
      maxPrice: r.maxPrice.toDecimal(),
      suggestedUnit: r.suggestedUnit,
      suggestedKind: r.suggestedKind,
      sourceName: r.sourceName,
      sourceUrl: r.sourceUrl,
    }));
  }
}
