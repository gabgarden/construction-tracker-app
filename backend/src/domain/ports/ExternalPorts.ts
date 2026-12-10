import { ItemKind, UnitOfMeasure } from '../catalog/UnitOfMeasure.js';
import { Money } from '../shared/Money.js';

export interface PriceEstimateItem {
  title: string;
  estimatedPrice: Money;
  minPrice: Money;
  maxPrice: Money;
  suggestedUnit: UnitOfMeasure;
  suggestedKind: ItemKind;
  sourceName: string;
  sourceUrl: string | null;
}

export interface ProductPriceLookupPort {
  searchEstimates(query: string): Promise<PriceEstimateItem[]>;
}

export interface PhotoStoragePort {
  save(key: string, buffer: Buffer, mimeType: string): Promise<void>;
  read(key: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
  delete(key: string): Promise<void>;
}

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}
