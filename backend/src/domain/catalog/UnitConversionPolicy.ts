import { DomainValidationError } from '../shared/DomainError.js';
import { isDiscreteUnit, UnitOfMeasure } from './UnitOfMeasure.js';

export type QuantityInputMode = 'DIRECT' | 'AREA_MEASURE';

export interface QuantityCalculationInput {
  inputMode: QuantityInputMode;
  inputQuantity: number;
  wasteMarginPercent: number;
  purchaseUnit: UnitOfMeasure;
  coveragePerUnit: number | null;
}

/**
 * Pure domain service that calculates the required purchase quantity
 * applying waste margin and optional coverage-per-unit conversion.
 */
export class UnitConversionPolicy {
  static calculatePurchaseQuantity(input: QuantityCalculationInput): number {
    if (!Number.isFinite(input.inputQuantity) || input.inputQuantity <= 0) {
      throw new DomainValidationError('Input quantity must be greater than zero.');
    }
    if (!Number.isFinite(input.wasteMarginPercent) || input.wasteMarginPercent < 0 || input.wasteMarginPercent > 2) {
      throw new DomainValidationError('Waste margin must be between 0% and 200%.');
    }

    const withWaste = input.inputQuantity * (1 + input.wasteMarginPercent);

    if (input.inputMode === 'AREA_MEASURE') {
      if (input.coveragePerUnit === null || !Number.isFinite(input.coveragePerUnit) || input.coveragePerUnit <= 0) {
        throw new DomainValidationError(
          'Coverage per unit must be defined and greater than zero for area/measure calculations.'
        );
      }
      const rawUnits = withWaste / input.coveragePerUnit;
      return isDiscreteUnit(input.purchaseUnit)
        ? Math.ceil(rawUnits - 1e-9)
        : Math.round(rawUnits * 100) / 100;
    }

    return isDiscreteUnit(input.purchaseUnit)
      ? Math.ceil(withWaste - 1e-9)
      : Math.round(withWaste * 100) / 100;
  }
}
