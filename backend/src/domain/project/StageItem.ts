import {
  DEFAULT_LABOR_WASTE_MARGIN,
  DEFAULT_MATERIAL_WASTE_MARGIN,
  ItemKind,
  UnitOfMeasure,
} from '../catalog/UnitOfMeasure.js';
import { QuantityInputMode, UnitConversionPolicy } from '../catalog/UnitConversionPolicy.js';
import { DomainValidationError } from '../shared/DomainError.js';
import { Money } from '../shared/Money.js';

export interface CreateStageItemProps {
  id: string;
  catalogProductId: string | null;
  kind: ItemKind;
  productName: string;
  purchaseUnit: UnitOfMeasure;
  unitPriceSnapshot: Money;
  inputMode: QuantityInputMode;
  inputQuantity: number;
  wasteMarginPercent?: number;
  coveragePerUnit?: number | null;
}

export interface ReconstituteStageItemProps {
  id: string;
  catalogProductId: string | null;
  kind: ItemKind;
  productName: string;
  purchaseUnit: UnitOfMeasure;
  unitPriceSnapshot: Money;
  inputMode: QuantityInputMode;
  inputQuantity: number;
  wasteMarginPercent: number;
  calculatedQuantity: number;
  estimatedCost: Money;
}

/**
 * Immutable price-snapshot line item within a Stage.
 * Price changes in the catalog never retroactively mutate existing StageItems.
 */
export class StageItem {
  private constructor(
    public readonly id: string,
    public readonly catalogProductId: string | null,
    public readonly kind: ItemKind,
    public readonly productName: string,
    public readonly purchaseUnit: UnitOfMeasure,
    public readonly unitPriceSnapshot: Money,
    public readonly inputMode: QuantityInputMode,
    public readonly inputQuantity: number,
    public readonly wasteMarginPercent: number,
    public readonly calculatedQuantity: number,
    public readonly estimatedCost: Money
  ) {}

  static create(props: CreateStageItemProps): StageItem {
    if (!props.productName || props.productName.trim().length < 2) {
      throw new DomainValidationError('Item product name must have at least 2 characters.');
    }

    const wasteMargin =
      props.wasteMarginPercent !== undefined
        ? props.wasteMarginPercent
        : props.kind === 'MATERIAL'
          ? DEFAULT_MATERIAL_WASTE_MARGIN
          : DEFAULT_LABOR_WASTE_MARGIN;

    const calculatedQuantity = UnitConversionPolicy.calculatePurchaseQuantity({
      inputMode: props.inputMode,
      inputQuantity: props.inputQuantity,
      wasteMarginPercent: wasteMargin,
      purchaseUnit: props.purchaseUnit,
      coveragePerUnit: props.coveragePerUnit ?? null,
    });

    const estimatedCost = props.unitPriceSnapshot.multiply(calculatedQuantity);

    return new StageItem(
      props.id,
      props.catalogProductId,
      props.kind,
      props.productName.trim(),
      props.purchaseUnit,
      props.unitPriceSnapshot,
      props.inputMode,
      props.inputQuantity,
      wasteMargin,
      calculatedQuantity,
      estimatedCost
    );
  }

  static reconstitute(props: ReconstituteStageItemProps): StageItem {
    return new StageItem(
      props.id,
      props.catalogProductId,
      props.kind,
      props.productName,
      props.purchaseUnit,
      props.unitPriceSnapshot,
      props.inputMode,
      props.inputQuantity,
      props.wasteMarginPercent,
      props.calculatedQuantity,
      props.estimatedCost
    );
  }
}
