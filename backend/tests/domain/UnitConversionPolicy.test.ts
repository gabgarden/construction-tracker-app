import { describe, expect, it } from 'vitest';
import { UnitConversionPolicy } from '../../src/domain/catalog/UnitConversionPolicy.js';
import { DomainValidationError } from '../../src/domain/shared/DomainError.js';

describe('UnitConversionPolicy', () => {
  it('should calculate discrete units (latas) from area measure with 10% waste margin', () => {
    // 25 m2 wall * 1.10 = 27.5 m2; 1 lata covers 10 m2 => 2.75 => ceil to 3 latas
    const qty = UnitConversionPolicy.calculatePurchaseQuantity({
      inputMode: 'AREA_MEASURE',
      inputQuantity: 25,
      wasteMarginPercent: 0.1,
      purchaseUnit: 'lata',
      coveragePerUnit: 10,
    });
    expect(qty).toBe(3);
  });

  it('should handle exact multiples without rounding up due to float precision', () => {
    // 20 m2 * 1.10 = 22.0 m2; coverage 2 m2 => 11 caixas
    const qty = UnitConversionPolicy.calculatePurchaseQuantity({
      inputMode: 'AREA_MEASURE',
      inputQuantity: 20,
      wasteMarginPercent: 0.1,
      purchaseUnit: 'caixa',
      coveragePerUnit: 2,
    });
    expect(qty).toBe(11);
  });

  it('should round continuous units (m2, m3) to 2 decimals instead of ceiling', () => {
    const qty = UnitConversionPolicy.calculatePurchaseQuantity({
      inputMode: 'DIRECT',
      inputQuantity: 2.5,
      wasteMarginPercent: 0.1,
      purchaseUnit: 'm3',
      coveragePerUnit: null,
    });
    expect(qty).toBe(2.75);
  });

  it('should ceiling discrete units in direct mode with waste margin', () => {
    const qty = UnitConversionPolicy.calculatePurchaseQuantity({
      inputMode: 'DIRECT',
      inputQuantity: 10,
      wasteMarginPercent: 0.1,
      purchaseUnit: 'saco',
      coveragePerUnit: null,
    });
    expect(qty).toBe(11);
  });

  it('should reject invalid quantity, waste margin, or missing coverage', () => {
    expect(() =>
      UnitConversionPolicy.calculatePurchaseQuantity({
        inputMode: 'DIRECT',
        inputQuantity: 0,
        wasteMarginPercent: 0.1,
        purchaseUnit: 'un',
        coveragePerUnit: null,
      })
    ).toThrow(DomainValidationError);

    expect(() =>
      UnitConversionPolicy.calculatePurchaseQuantity({
        inputMode: 'AREA_MEASURE',
        inputQuantity: 10,
        wasteMarginPercent: 0.1,
        purchaseUnit: 'lata',
        coveragePerUnit: null,
      })
    ).toThrow(DomainValidationError);

    expect(() =>
      UnitConversionPolicy.calculatePurchaseQuantity({
        inputMode: 'DIRECT',
        inputQuantity: 10,
        wasteMarginPercent: -0.05,
        purchaseUnit: 'un',
        coveragePerUnit: null,
      })
    ).toThrow(DomainValidationError);
  });
});
